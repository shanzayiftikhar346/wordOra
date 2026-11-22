import Document from '../models/Document.js';
import DocumentVersion from '../models/DocumentVersion.js';
import Settings from '../models/Settings.js';
import { sanitizeContent, cleanTitle } from '../utils/sanitize.js';
import { snapshotDocument } from '../utils/versions.js';

const DEFAULT_TITLE = 'Untitled document';
const COLLATION = { locale: 'en', strength: 2 }; // sort names ignoring capital letters

// The sort choices of the Dashboard and the Settings page
const SORTS = {
  modified: { modifiedAt: -1 },
  opened: { openedAt: -1 },
  created: { createdAt: -1 },
  nameAsc: { title: 1 },
  nameDesc: { title: -1 },
};

const VIEWS = ['all', 'recent', 'starred', 'trash'];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const notFound = (res) => res.status(404).json({ message: 'Document not found.' });

// The document as JSON, without its (possibly large) content
function withoutContent(doc) {
  const json = doc.toJSON();
  delete json.content;
  return json;
}

// A date sent by the browser, or nothing if it is missing, invalid or in the future
function safeDate(value) {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getTime() > Date.now()) return undefined;
  return date;
}

// ----------------------------------------------------------------------------
// List, search and sort
//   GET /api/documents?view=all|recent|starred|trash&search=text&sort=modified&limit=500
// ----------------------------------------------------------------------------
export async function listDocuments(req, res) {
  const owner = req.user._id;

  const view = VIEWS.includes(req.query.view) ? req.query.view : 'all';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';

  // Sort: the request, else "opened" for the Recent view, else the user's saved default
  let sortKey =
    typeof req.query.sort === 'string' && Object.hasOwn(SORTS, req.query.sort)
      ? req.query.sort
      : null;

  if (!sortKey) {
    if (view === 'recent') {
      sortKey = 'opened';
    } else {
      const settings = await Settings.findOne({ user: owner }).select('defaultSort').lean();
      sortKey =
        settings && Object.hasOwn(SORTS, settings.defaultSort) ? settings.defaultSort : 'modified';
    }
  }

  const filter = { owner, trashed: view === 'trash' };
  if (view === 'starred') filter.starred = true;
  if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };

  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 500, 1), 1000);

  const [documents, all, starred, trash] = await Promise.all([
    Document.find(filter)
      .select('-content') // lists do not need the content
      .sort({ ...SORTS[sortKey], _id: -1 })
      .collation(COLLATION)
      .limit(limit),
    Document.countDocuments({ owner, trashed: false }),
    Document.countDocuments({ owner, trashed: false, starred: true }),
    Document.countDocuments({ owner, trashed: true }),
  ]);

  res.json({ documents, counts: { all, starred, trash }, view, sort: sortKey });
}

// ----------------------------------------------------------------------------
// Create
// ----------------------------------------------------------------------------
export async function createDocument(req, res) {
  const { title, type, content } = req.body;

  const document = await Document.create({
    owner: req.user._id,
    title: cleanTitle(title) || DEFAULT_TITLE,
    type: type || 'Document',
    content: sanitizeContent(content),
  });

  res.status(201).json({ document });
}

// ----------------------------------------------------------------------------
// Import documents. Used for imported files and for the one-time
// "import my browser documents" step (up to 100 documents at once).
// The answer lists the new documents in the same order as the request.
// ----------------------------------------------------------------------------
export async function importDocuments(req, res) {
  const items = req.body.documents;

  const created = await Document.create(
    items.map((item) => {
      const trashed = item.trashed === true;
      return {
        owner: req.user._id,
        title: cleanTitle(item.title) || DEFAULT_TITLE,
        type: item.type || 'Imported',
        content: sanitizeContent(item.content),
        starred: item.starred === true,
        trashed,
        trashedAt: trashed ? new Date() : undefined,
        page: item.page,
        createdAt: safeDate(item.createdAt),
        modifiedAt: safeDate(item.modifiedAt),
        openedAt: safeDate(item.openedAt),
      };
    })
  );

  res.status(201).json({
    imported: created.length,
    documents: created.map(withoutContent),
  });
}

// ----------------------------------------------------------------------------
// One document (with its content)
// ----------------------------------------------------------------------------
export async function getDocument(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id }).select(
    '+shareToken'
  );
  if (!document) return notFound(res);

  res.json({ document });
}

// ----------------------------------------------------------------------------
// Rename
// ----------------------------------------------------------------------------
export async function updateTitle(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id }).select(
    '-content'
  );
  if (!document) return notFound(res);

  document.title = cleanTitle(req.body.title) || DEFAULT_TITLE;
  document.modifiedAt = new Date();
  await document.save();

  res.json({ document });
}

// ----------------------------------------------------------------------------
// Save content (manual save and autosave)
//   body: { content, title?, autosave?, baseModifiedAt?, force? }
//
// Conflicts: the browser sends the "modifiedAt" it last saw as baseModifiedAt.
// If the document was saved somewhere else since then (another tab or device),
// the answer is 409 with code "conflict" and nothing is overwritten.
// Sending { "force": true } saves anyway.
// ----------------------------------------------------------------------------
export async function saveContent(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id });
  if (!document) return notFound(res);

  if (document.trashed) {
    return res
      .status(409)
      .json({ message: 'This document is in the trash. Restore it before editing.' });
  }

  const { content, title, autosave, baseModifiedAt, force } = req.body;

  if (force !== true && baseModifiedAt) {
    const base = new Date(baseModifiedAt).getTime();
    if (!Number.isNaN(base) && document.modifiedAt.getTime() > base) {
      return res.status(409).json({
        code: 'conflict',
        message:
          'This document was changed somewhere else (another tab or device) since you opened it.',
        modifiedAt: document.modifiedAt,
      });
    }
  }

  document.content = sanitizeContent(content);
  if (title !== undefined) document.title = cleanTitle(title) || DEFAULT_TITLE;
  document.modifiedAt = new Date();
  await document.save();

  // History: a manual save always keeps a version (if something changed);
  // autosave keeps one at most every 10 minutes.
  await snapshotDocument(document, autosave === true ? 'autosave' : 'manual');

  res.json({ document: withoutContent(document), savedAt: document.modifiedAt });
}

// ----------------------------------------------------------------------------
// Small updates that do not change "last modified"
// ----------------------------------------------------------------------------
export async function markOpened(req, res) {
  const openedAt = new Date();
  const result = await Document.updateOne(
    { _id: req.params.id, owner: req.user._id },
    { $set: { openedAt } }
  );
  if (result.matchedCount === 0) return notFound(res);

  res.json({ openedAt });
}

export async function updatePage(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id }).select(
    'page'
  );
  if (!document) return notFound(res);

  const current =
    document.page && typeof document.page.toObject === 'function' ? document.page.toObject() : {};
  document.page = { ...current, ...req.body };
  await document.save();

  res.json({ page: document.page });
}

export async function setStarred(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id }).select(
    'starred'
  );
  if (!document) return notFound(res);

  // { "starred": true/false } sets it. Without a value, it switches.
  document.starred = typeof req.body.starred === 'boolean' ? req.body.starred : !document.starred;
  await document.save();

  res.json({ starred: document.starred });
}

// ----------------------------------------------------------------------------
// Trash, restore, delete
// ----------------------------------------------------------------------------
export async function moveToTrash(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id }).select(
    'trashed trashedAt'
  );
  if (!document) return notFound(res);

  document.trashed = true;
  document.trashedAt = new Date();
  await document.save();

  res.json({ trashed: true, trashedAt: document.trashedAt });
}

export async function restoreDocument(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id }).select(
    'trashed trashedAt'
  );
  if (!document) return notFound(res);

  document.trashed = false;
  document.trashedAt = undefined;
  await document.save();

  res.json({ trashed: false });
}

// Permanent delete. Only documents that are already in the trash.
export async function deleteForever(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id }).select(
    'trashed'
  );
  if (!document) return notFound(res);

  if (!document.trashed) {
    return res
      .status(409)
      .json({ message: 'Move the document to the trash before deleting it forever.' });
  }

  await Promise.all([
    Document.deleteOne({ _id: document._id }),
    DocumentVersion.deleteMany({ document: document._id }),
  ]);

  res.json({ message: 'The document was deleted forever.' });
}

export async function emptyTrash(req, res) {
  const trashed = await Document.find({ owner: req.user._id, trashed: true }).select('_id').lean();
  const ids = trashed.map((d) => d._id);

  if (ids.length > 0) {
    await Promise.all([
      Document.deleteMany({ _id: { $in: ids }, owner: req.user._id }),
      DocumentVersion.deleteMany({ document: { $in: ids } }),
    ]);
  }

  res.json({ deleted: ids.length });
}

// Delete every document of the user (Settings > "Delete all documents").
// The request must contain { "confirm": true }.
export async function deleteAllDocuments(req, res) {
  const [documents] = await Promise.all([
    Document.deleteMany({ owner: req.user._id }),
    DocumentVersion.deleteMany({ owner: req.user._id }),
  ]);

  res.json({ deleted: documents.deletedCount });
}

// ----------------------------------------------------------------------------
// Duplicate / Save a copy
//   body (optional): { title, content }
// ----------------------------------------------------------------------------
export async function duplicateDocument(req, res) {
  const source = await Document.findOne({ _id: req.params.id, owner: req.user._id });
  if (!source) return notFound(res);

  const { title, content } = req.body;

  const copy = await Document.create({
    owner: req.user._id,
    title: cleanTitle(title) || `${source.title} - Copy`.slice(0, 200),
    type: source.type,
    content: content !== undefined ? sanitizeContent(content) : source.content,
    page:
      source.page && typeof source.page.toObject === 'function' ? source.page.toObject() : undefined,
  });

  res.status(201).json({ document: withoutContent(copy) });
}

// ----------------------------------------------------------------------------
// Download everything (Settings > "Download all documents")
// ----------------------------------------------------------------------------
export async function exportAll(req, res) {
  const documents = await Document.find({ owner: req.user._id }).sort({ createdAt: 1 });

  res.setHeader('Content-Disposition', 'attachment; filename="wordora-documents.json"');
  res.json({
    app: 'WordOra',
    exportedAt: new Date().toISOString(),
    user: {
      fullName: req.user.fullName,
      username: req.user.username,
      email: req.user.email,
    },
    documents,
  });
}
