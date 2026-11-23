// featureStore.js — tiny shared state that lives OUTSIDE React.
//
// Ribbon tabs are unmounted when you switch tabs, so anything that must survive a tab
// switch (Track Changes on/off, recipient list, ...) is kept here and read with useStore().
import { useSyncExternalStore } from 'react';

// persistKeys: which keys are saved to localStorage (null = nothing is saved).
// BACKEND INTEGRATION POINT: when a backend exists, replace the localStorage read/write
// below with API calls so this data is saved with the document / the user's account.
export function createStore(storageKey, initial, persistKeys = null) {
  let state = { ...initial };
  const listeners = new Set();

  if (storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) state = { ...initial, ...JSON.parse(raw) };
    } catch {
      // unreadable saved data: start with the defaults
    }
  }

  const save = () => {
    if (!storageKey) return;
    try {
      const out = {};
      (persistKeys || Object.keys(state)).forEach((k) => { out[k] = state[k]; });
      localStorage.setItem(storageKey, JSON.stringify(out));
    } catch {
      // storage full / blocked: keep working in memory
    }
  };

  return {
    get: () => state,
    set(patch) {
      state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
      save();
      listeners.forEach((fn) => fn());
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
}

export const useStore = (store) => useSyncExternalStore(store.subscribe, store.get, store.get);
