const KEY = 'wordora_docs_v1';

const BACKUP_KEY = 'wordora_docs_v1_unreadable_backup';

// What is stored in this browser:
//   { state: 'missing' }              nothing saved yet (first visit)
//   { state: 'ok', docs: [...] }      the saved documents
//   { state: 'unreadable' }           something is saved but cannot be read
// An unreadable value is copied to a backup key before anything can overwrite it.
export function inspectDocs() {
  let raw;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return { state: 'unreadable' }; // the browser blocks storage
  }

  if (raw === null || raw === '') return { state: 'missing' };

  try {
    const docs = JSON.parse(raw);
    if (Array.isArray(docs)) return { state: 'ok', docs };
  } catch {
    // falls through to "unreadable"
  }

  try {
    if (localStorage.getItem(BACKUP_KEY) === null) localStorage.setItem(BACKUP_KEY, raw);
  } catch {
    // nothing more can be done
  }
  return { state: 'unreadable' };
}

export function loadDocs() {
  const found = inspectDocs();
  return found.state === 'ok' ? found.docs : null;
}

export function saveDocs(docs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(docs));
    return true;
  } catch (error) {
    console.error('Could not save documents', error);
    return false;
  }
}

export function listDocs() {
  return loadDocs() || [];
}

export function getDoc(id) {
  return listDocs().find((d) => d.id === id) || null;
}

export function touchDoc(id) {
  const now = new Date().toISOString();
  saveDocs(listDocs().map((d) => (d.id === id ? { ...d, openedAt: now } : d)));
}

const newId = () =>
  crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;

export function makeDoc(template, title) {
  const now = new Date().toISOString();
  return {
    id: newId(),
    title: title || (template.id === 'blank' ? 'Untitled document' : template.name),
    type: template.type,
    content: template.content,
    starred: false,
    trashed: false,
    createdAt: now,
    modifiedAt: now,
    openedAt: now,
  };
}

export function createDoc(template) {
  const doc = makeDoc(template);
  saveDocs([doc, ...listDocs()]);
  return doc;
}

export function createDocFromImport({ title, content, type = 'Imported' }) {
  const doc = makeDoc({ id: 'import', name: title, type, content }, title);
  saveDocs([doc, ...listDocs()]);
  return doc;
}

// Changes some fields of a document and updates its modified time.
// Returns the updated document, or null if it failed.
export function updateDoc(id, changes) {
  const docs = listDocs();
  const index = docs.findIndex((d) => d.id === id);
  if (index === -1) return null;

  const updated = { ...docs[index], ...changes, modifiedAt: new Date().toISOString() };
  const next = [...docs];
  next[index] = updated;
  return saveDocs(next) ? updated : null;
}

// A copy with its own new ID. The original is not touched.
export function duplicateDoc(source, title, content) {
  const now = new Date().toISOString();
  const copy = {
    ...source,
    id: newId(),
    title,
    content: content ?? source.content,
    starred: false,
    trashed: false,
    createdAt: now,
    modifiedAt: now,
    openedAt: now,
  };
  return saveDocs([copy, ...listDocs()]) ? copy : null;
}

// Saves the print page setup of a document without changing its modified time
export function setDocPage(id, page) {
  const docs = listDocs();
  const index = docs.findIndex((d) => d.id === id);
  if (index === -1) return false;
  const next = [...docs];
  next[index] = { ...docs[index], page };
  return saveDocs(next);
}