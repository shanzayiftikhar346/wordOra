import Document from '../models/Document.js';
import DocumentVersion from '../models/DocumentVersion.js';
import { sanitizeContent } from '../utils/sanitize.js';
import { snapshotDocument } from '../utils/versions.js';

const notFound = (res) => res.status(404).json({ message: 'Document not found.' });
const versionNotFound = (res) => res.status(404).json({ message: 'Version not found.' });

// GET /api/documents/:id/versions  (newest first, without content)
export async function listVersions(req, res) {
  const exists = await Document.exists({ _id: req.params.id, owner: req.user._id });
  if (!exists) return notFound(res);

  const versions = await DocumentVersion.find({ document: req.params.id, owner: req.user._id })
    .sort({ createdAt: -1 })
    .select('-content');

  res.json({ versions });
}

// GET /api/documents/:id/versions/:versionId  (with content, for a preview)
export async function getVersion(req, res) {
  const version = await DocumentVersion.findOne({
    _id: req.params.versionId,
    document: req.params.id,
    owner: req.user._id,
  });
  if (!version) return versionNotFound(res);

  res.json({ version });
}

// POST /api/documents/:id/versions/:versionId/restore
// The current state is saved as a version first, so a restore can be undone.
export async function restoreVersion(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id });
  if (!document) return notFound(res);

  if (document.trashed) {
    return res
      .status(409)
      .json({ message: 'This document is in the trash. Restore it before editing.' });
  }

  const version = await DocumentVersion.findOne({
    _id: req.params.versionId,
    document: document._id,
    owner: req.user._id,
  });
  if (!version) return versionNotFound(res);

  await snapshotDocument(document, 'before-restore');

  document.content = sanitizeContent(version.content);
  document.title = version.title || document.title;
  document.modifiedAt = new Date();
  await document.save();

  res.json({ document });
}
