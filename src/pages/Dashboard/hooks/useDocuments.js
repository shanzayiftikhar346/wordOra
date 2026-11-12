import { useState, useRef } from 'react';
import { templates } from '../data/templates';
import { loadDocs, saveDocs, makeDoc } from '../../../services/documentService';

function seedDocs() {
  const hoursAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();
  const seeds = [
    { t: 'project-proposal', title: 'Website Redesign Proposal', h: 2, starred: true },
    { t: 'meeting-notes', title: 'Weekly Team Meeting', h: 26, starred: false },
    { t: 'academic-assignment', title: 'Web Technologies Assignment', h: 70, starred: true },
    { t: 'resume', title: 'My Resume', h: 200, starred: false },
  ];

  return seeds.map(({ t, title, h, starred }) => ({
    ...makeDoc(templates.find((tpl) => tpl.id === t), title),
    starred,
    createdAt: hoursAgo(h + 24),
    modifiedAt: hoursAgo(h),
    openedAt: hoursAgo(h),
  }));
}

export function useDocuments() {
  const [docs, setDocs] = useState(() => {
    const stored = loadDocs();
    if (stored) return stored;
    const seeded = seedDocs();
    saveDocs(seeded);
    return seeded;
  });
  const docsRef = useRef(docs);

  // Save immediately so the editor page can find a new document right away
  const commit = (next) => {
    docsRef.current = next;
    saveDocs(next);
    setDocs(next);
  };

  const change = (id, changes) =>
    commit(docsRef.current.map((d) => (d.id === id ? { ...d, ...changes } : d)));

  const createDocument = (template) => {
    const doc = makeDoc(template);
    commit([doc, ...docsRef.current]);
    return doc;
  };

  const renameDocument = (id, title) =>
    change(id, {
      title: title.trim() || 'Untitled document',
      modifiedAt: new Date().toISOString(),
    });

  const toggleStar = (id) => {
    const doc = docsRef.current.find((d) => d.id === id);
    if (doc) change(id, { starred: !doc.starred });
  };

  const moveToTrash = (id) => change(id, { trashed: true });
  const restore = (id) => change(id, { trashed: false });
  const deleteForever = (id) => commit(docsRef.current.filter((d) => d.id !== id));
  const emptyTrash = () => commit(docsRef.current.filter((d) => !d.trashed));
  const resetDocuments = () => commit(seedDocs());
  const clearDocuments = () => commit([]);

  return {
    docs,
    createDocument,
    renameDocument,
    toggleStar,
    moveToTrash,
    restore,
    deleteForever,
    emptyTrash,
    resetDocuments,
    clearDocuments,
  };
}