import { useState, useEffect, useCallback, useRef } from 'react';
import { documentStore } from '../../../services/documentStore';

// The documents of the dashboard. They come from the server for signed-in
// users and from this browser for guests (see documentStore).
export function useDocuments() {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Set only when the list itself could not be loaded (so it is not shown as "no documents")
  const [loadError, setLoadError] = useState('');
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    try {
      const list = await documentStore.list();
      if (mounted.current) {
        setDocs(list);
        setError('');
        setLoadError('');
      }
    } catch (err) {
      if (mounted.current) {
        setError(err.message || 'Could not load your documents.');
        setLoadError(err.message || 'Could not load your documents.');
      }
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  // The first load
  useEffect(() => {
    documentStore
      .list()
      .then((list) => {
        if (mounted.current) setDocs(list);
      })
      .catch((err) => {
        if (!mounted.current) return;
        setError(err.message || 'Could not load your documents.');
        setLoadError(err.message || 'Could not load your documents.');
      })
      .finally(() => {
        if (mounted.current) setLoading(false);
      });
  }, []);

  const clearError = () => setError('');

  // Runs an action. On a problem the message is shown and null is returned.
  const run = async (action, fallback) => {
    try {
      setError('');
      return await action();
    } catch (err) {
      if (mounted.current) setError(err.message || fallback);
      return null;
    }
  };

  const patch = (id, changes) =>
    setDocs((list) => list.map((d) => (d.id === id ? { ...d, ...changes } : d)));

  // Answers with the new document (or null if it could not be created)
  const createDocument = (template) =>
    run(async () => {
      const doc = await documentStore.create(template);
      setDocs((list) => [doc, ...list]);
      return doc;
    }, 'Could not create the document.');

  const renameDocument = (id, title) =>
    run(async () => {
      const updated = await documentStore.rename(id, title.trim() || 'Untitled document');
      patch(id, { title: updated.title, modifiedAt: updated.modifiedAt });
    }, 'Could not rename the document.');

  const toggleStar = (id) => {
    const doc = docs.find((d) => d.id === id);
    if (!doc) return null;

    return run(async () => {
      await documentStore.setStarred(id, !doc.starred);
      patch(id, { starred: !doc.starred });
    }, 'Could not change the star.');
  };

  const moveToTrash = (id) =>
    run(async () => {
      await documentStore.trash(id);
      patch(id, { trashed: true });
    }, 'Could not move the document to the trash.');

  const restore = (id) =>
    run(async () => {
      await documentStore.restore(id);
      patch(id, { trashed: false });
    }, 'Could not restore the document.');

  const deleteForever = (id) =>
    run(async () => {
      await documentStore.deleteForever(id);
      setDocs((list) => list.filter((d) => d.id !== id));
    }, 'Could not delete the document.');

  const emptyTrash = () =>
    run(async () => {
      await documentStore.emptyTrash();
      setDocs((list) => list.filter((d) => !d.trashed));
    }, 'Could not empty the trash.');

  return {
    docs,
    loading,
    error,
    loadError,
    clearError,
    reload,
    createDocument,
    renameDocument,
    toggleStar,
    moveToTrash,
    restore,
    deleteForever,
    emptyTrash,
  };
}
