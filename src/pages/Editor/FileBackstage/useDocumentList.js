import { useState, useEffect, useCallback } from 'react';
import { documentStore } from '../../../services/documentStore';

// Loads the documents for the File screens (Home, Open).
//   status: 'loading' | 'ready' | 'error'
// "ready" with no documents is the only case that means "you have no documents".
// A failed request is 'error' (with a message and reload()), never an empty list.
function clean(list) {
  if (!Array.isArray(list)) throw new Error('The documents came back in an unexpected form.');

  return list
    .filter((d) => d && d.id)
    .map((d) => ({ ...d, title: typeof d.title === 'string' && d.title ? d.title : 'Untitled document' }));
}

export function useDocumentList() {
  const [state, setState] = useState({ status: 'loading', docs: [], error: '' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    documentStore
      .list()
      .then((list) => {
        if (!cancelled) setState({ status: 'ready', docs: clean(list), error: '' });
      })
      .catch((err) => {
        if (cancelled) return;
        setState((previous) => ({
          status: 'error',
          docs: previous.docs,
          error: (err && err.message) || 'Could not load your documents.',
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, status: 'loading', error: '' }));
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, reload, source: documentStore.kind };
}
