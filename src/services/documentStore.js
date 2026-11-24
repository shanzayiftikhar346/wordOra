// ---------------------------------------------------------------------------
// The one place the screens use to read and write documents.
//
// Every method is async and works the same for everybody. Behind it are two
// "adapters":
//   - localAdapter: guests. Documents stay in this browser (localStorage).
//   - apiAdapter:   signed-in users. Documents live on the WordOra server.
// The adapter is chosen on every call from the sign-in state, so a screen never
// needs to know which one it is talking to.
//
// Errors are thrown as Error objects with a message that is safe to show.
// ---------------------------------------------------------------------------
import { apiRequest } from './apiClient';
import { getSession } from './sessionStore';
import {
  loadDocs,
  inspectDocs,
  saveDocs,
  listDocs,
  getDoc,
  touchDoc,
  makeDoc,
  createDoc,
  createDocFromImport,
  updateDoc,
  duplicateDoc,
  setDocPage,
} from './documentService';
import { templates } from '../pages/Dashboard/data/templates';

const DEFAULT_TITLE = 'Untitled document';
const IMPORT_BATCH = 20; // documents per request when importing

// The four sample documents that guests get the first time
export const SEED_TITLES = [
  'Website Redesign Proposal',
  'Weekly Team Meeting',
  'Web Technologies Assignment',
  'My Resume',
];

function seedDocs() {
  const hoursAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();
  const seeds = [
    { t: 'project-proposal', title: SEED_TITLES[0], h: 2, starred: true },
    { t: 'meeting-notes', title: SEED_TITLES[1], h: 26, starred: false },
    { t: 'academic-assignment', title: SEED_TITLES[2], h: 70, starred: true },
    { t: 'resume', title: SEED_TITLES[3], h: 200, starred: false },
  ];

  return seeds.map(({ t, title, h, starred }) => ({
    ...makeDoc(templates.find((tpl) => tpl.id === t), title),
    starred,
    createdAt: hoursAgo(h + 24),
    modifiedAt: hoursAgo(h),
    openedAt: hoursAgo(h),
  }));
}

// What a new document from a template looks like on the server
const fromTemplate = (template) => ({
  title: template.id === 'blank' ? DEFAULT_TITLE : template.name,
  type: template.type,
  content: template.content,
});

// ------------------------------------------------------------------ guests
function changeLocal(id, changes) {
  const docs = listDocs();
  const index = docs.findIndex((d) => d.id === id);
  if (index === -1) throw new Error('This document could not be found.');

  const next = [...docs];
  next[index] = { ...docs[index], ...changes };
  if (!saveDocs(next)) throw new Error('Could not save in this browser. Its storage may be full.');
  return next[index];
}

const localAdapter = {
  kind: 'local',
  capabilities: { history: false, share: false, import: false },

  async list() {
    const found = inspectDocs();

    if (found.state === 'ok') return found.docs;

    // Sample documents are only added on the very first visit. If something is saved
    // but cannot be read, it is left untouched and the problem is reported instead.
    if (found.state === 'unreadable') {
      throw new Error(
        'The documents saved in this browser could not be read. They have not been changed or deleted.'
      );
    }

    const seeded = seedDocs();
    saveDocs(seeded);
    return seeded;
  },

  async get(id) {
    return getDoc(id);
  },

  async create(template) {
    return createDoc(template);
  },

  async createFromImport({ title, content, type = 'Imported' }) {
    return createDocFromImport({ title, content, type });
  },

  async saveContent(id, { title, content }) {
    const updated = updateDoc(id, { title, content });
    if (!updated) throw new Error('Could not save the document.');
    return updated;
  },

  async rename(id, title) {
    const updated = updateDoc(id, { title: title.trim() || DEFAULT_TITLE });
    if (!updated) throw new Error('Could not rename the document.');
    return updated;
  },

  async touch(id) {
    touchDoc(id);
  },

  async setPage(id, page) {
    if (!setDocPage(id, page)) throw new Error('Could not save the page setup.');
    return page;
  },

  async setStarred(id, starred) {
    return changeLocal(id, { starred });
  },

  async trash(id) {
    return changeLocal(id, { trashed: true });
  },

  async restore(id) {
    return changeLocal(id, { trashed: false });
  },

  async deleteForever(id) {
    saveDocs(listDocs().filter((d) => d.id !== id));
  },

  async emptyTrash() {
    saveDocs(listDocs().filter((d) => !d.trashed));
  },

  async deleteAll() {
    saveDocs([]);
  },

  async duplicate(id, { title, content } = {}) {
    const source = getDoc(id);
    if (!source) throw new Error('This document could not be found.');

    const copy = duplicateDoc(source, title || `${source.title} - Copy`, content);
    if (!copy) throw new Error('Could not save the copy.');
    return copy;
  },

  async exportAll() {
    return listDocs();
  },
};

// ------------------------------------------------------------ signed-in users
const apiAdapter = {
  kind: 'api',
  capabilities: { history: true, share: true, import: true },

  // Everything: the documents and the ones in the trash
  async list() {
    const [live, trashed] = await Promise.all([
      apiRequest('/documents?view=all&limit=1000'),
      apiRequest('/documents?view=trash&limit=1000'),
    ]);
    return [...live.documents, ...trashed.documents];
  },

  // The document with its content, or null if there is no such document
  async get(id) {
    try {
      const { document } = await apiRequest(`/documents/${encodeURIComponent(id)}`);
      return document;
    } catch (error) {
      if (error.status === 404) return null;
      throw error;
    }
  },

  async create(template) {
    const { document } = await apiRequest('/documents', {
      method: 'POST',
      body: fromTemplate(template),
    });
    return document;
  },

  async createFromImport({ title, content, type = 'Imported' }) {
    const { document } = await apiRequest('/documents', {
      method: 'POST',
      body: { title, type, content },
    });
    return document;
  },

  // Answers with the document (without content). A save that clashes with a save
  // from another tab fails with error.code === 'conflict'.
  async saveContent(id, { title, content, autosave, baseModifiedAt, force }) {
    const body = { content, autosave: autosave === true };
    if (title !== undefined) body.title = title;
    if (baseModifiedAt) body.baseModifiedAt = baseModifiedAt;
    if (force === true) body.force = true;

    const { document } = await apiRequest(`/documents/${encodeURIComponent(id)}/content`, {
      method: 'PUT',
      body,
    });
    return document;
  },

  async rename(id, title) {
    const { document } = await apiRequest(`/documents/${encodeURIComponent(id)}/title`, {
      method: 'PATCH',
      body: { title },
    });
    return document;
  },

  // "Last opened" is only a convenience, so a failure is ignored
  async touch(id) {
    try {
      await apiRequest(`/documents/${encodeURIComponent(id)}/opened`, { method: 'PATCH' });
    } catch {
      // not important
    }
  },

  async setPage(id, page) {
    const data = await apiRequest(`/documents/${encodeURIComponent(id)}/page`, {
      method: 'PATCH',
      body: page,
    });
    return data.page;
  },

  async setStarred(id, starred) {
    return apiRequest(`/documents/${encodeURIComponent(id)}/star`, {
      method: 'PATCH',
      body: { starred },
    });
  },

  async trash(id) {
    return apiRequest(`/documents/${encodeURIComponent(id)}/trash`, { method: 'PATCH' });
  },

  async restore(id) {
    return apiRequest(`/documents/${encodeURIComponent(id)}/restore`, { method: 'PATCH' });
  },

  async deleteForever(id) {
    await apiRequest(`/documents/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async emptyTrash() {
    await apiRequest('/documents/trash', { method: 'DELETE' });
  },

  async deleteAll() {
    await apiRequest('/documents/all', { method: 'DELETE', body: { confirm: true } });
  },

  async duplicate(id, { title, content } = {}) {
    const body = {};
    if (title) body.title = title;
    if (content !== undefined) body.content = content;

    const { document } = await apiRequest(`/documents/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
      body,
    });
    return document;
  },

  async exportAll() {
    const data = await apiRequest('/documents/export/all');
    return data.documents;
  },

  // Sends documents in groups so one request never gets too large.
  // Answers with the new documents in the same order.
  async importMany(items) {
    const created = [];
    for (let i = 0; i < items.length; i += IMPORT_BATCH) {
      const data = await apiRequest('/documents/import', {
        method: 'POST',
        body: { documents: items.slice(i, i + IMPORT_BATCH) },
      });
      created.push(...data.documents);
    }
    return created;
  },

  versions: {
    async list(id) {
      const data = await apiRequest(`/documents/${encodeURIComponent(id)}/versions`);
      return data.versions;
    },

    async get(id, versionId) {
      const data = await apiRequest(
        `/documents/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}`
      );
      return data.version;
    },

    // Answers with the whole document (with content) after the restore
    async restore(id, versionId) {
      const data = await apiRequest(
        `/documents/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/restore`,
        { method: 'POST' }
      );
      return data.document;
    },
  },

  share: {
    // Turns the read-only link on (or makes a new one with regenerate = true)
    async create(id, regenerate = false) {
      return apiRequest(`/documents/${encodeURIComponent(id)}/share`, {
        method: 'POST',
        body: regenerate ? { regenerate: true } : {},
      });
    },

    async remove(id) {
      await apiRequest(`/documents/${encodeURIComponent(id)}/share`, { method: 'DELETE' });
    },
  },
};

// ------------------------------------------------------------- the interface
const current = () => (getSession() ? apiAdapter : localAdapter);

function needs(feature) {
  const adapter = current();
  if (!adapter.capabilities[feature]) {
    throw new Error('Please sign in to use this feature.');
  }
  return adapter;
}

const SHARED_METHODS = [
  'list', 'get', 'create', 'createFromImport', 'saveContent', 'rename', 'touch',
  'setPage', 'setStarred', 'trash', 'restore', 'deleteForever', 'emptyTrash',
  'deleteAll', 'duplicate', 'exportAll',
];

export const documentStore = {
  // "local" for guests, "api" for signed-in users
  get kind() {
    return current().kind;
  },

  // What the current kind of user can do: { history, share, import }
  get capabilities() {
    return current().capabilities;
  },

  // Only for signed-in users
  importMany: (items) => needs('import').importMany(items),
  versions: {
    list: (id) => needs('history').versions.list(id),
    get: (id, versionId) => needs('history').versions.get(id, versionId),
    restore: (id, versionId) => needs('history').versions.restore(id, versionId),
  },
  share: {
    create: (id, regenerate) => needs('share').share.create(id, regenerate),
    remove: (id) => needs('share').share.remove(id),
  },
};

for (const name of SHARED_METHODS) {
  documentStore[name] = (...args) => current()[name](...args);
}

// The documents saved in this browser (used by the one-time import step)
export function listLocalDocuments() {
  return loadDocs() || [];
}

export { localAdapter, apiAdapter };
