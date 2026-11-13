const KEY = 'wordora_docs_v1';

export function loadDocs() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveDocs(docs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(docs));
  } catch (error) {
    console.error('Could not save documents', error);
  }
}

export function getDoc(id) {
  return (loadDocs() || []).find((d) => d.id === id) || null;
}

export function touchDoc(id) {
  const docs = loadDocs() || [];
  const now = new Date().toISOString();
  saveDocs(docs.map((d) => (d.id === id ? { ...d, openedAt: now } : d)));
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
export function listDocs() {
  return loadDocs() || [];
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