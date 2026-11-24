// Run with:  npm run test:storage
// Checks how guest documents (kept in this browser) are loaded.
import test from 'node:test';
import assert from 'node:assert/strict';

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}

// Loads the modules fresh with a given storage (and no signed-in user)
async function load(initial) {
  globalThis.localStorage = fakeStorage(initial);
  const store = await import('./documentStore.js?' + Math.random());
  return { store: store.documentStore, storage: globalThis.localStorage };
}

const doc = (id, extra = {}) => ({ id, title: 'Doc ' + id, content: '<p>x</p>', trashed: false, starred: false,
  createdAt: '2026-01-01T00:00:00Z', modifiedAt: '2026-01-02T00:00:00Z', openedAt: '2026-01-02T00:00:00Z', ...extra });

test('guest: first visit gets the 4 sample documents, once', async () => {
  const { store, storage } = await load();
  assert.equal(store.kind, 'local');
  assert.equal((await store.list()).length, 4);
  const saved = storage.data.wordora_docs_v1;
  assert.equal((await store.list()).length, 4);
  assert.equal(storage.data.wordora_docs_v1, saved); // not seeded a second time
});

test('guest: saved documents are returned as they are (including trashed, starred)', async () => {
  const mine = [doc('a'), doc('b', { trashed: true }), doc('c', { starred: true })];
  const { store } = await load({ wordora_docs_v1: JSON.stringify(mine) });
  const list = await store.list();
  assert.deepEqual(list.map((d) => d.id), ['a', 'b', 'c']);
});

test('guest: an empty saved list stays empty (no samples are added back)', async () => {
  const { store } = await load({ wordora_docs_v1: '[]' });
  assert.deepEqual(await store.list(), []);
});

test('guest: unreadable storage is reported and NOT overwritten with samples', async () => {
  const broken = '[{"id":"a","title":"My thesis"'; // cut off in the middle
  const { store, storage } = await load({ wordora_docs_v1: broken });
  await assert.rejects(() => store.list(), /could not be read/);
  assert.equal(storage.data.wordora_docs_v1, broken); // untouched
  assert.equal(storage.data.wordora_docs_v1_unreadable_backup, broken); // and copied aside
});

test('guest: storage that is not a list is treated as unreadable', async () => {
  const { store, storage } = await load({ wordora_docs_v1: '{"oops":true}' });
  await assert.rejects(() => store.list(), /could not be read/);
  assert.equal(storage.data.wordora_docs_v1, '{"oops":true}');
});

test('guest: a blocked browser storage is an error, not an empty list', async () => {
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  const { documentStore } = await import('./documentStore.js?' + Math.random());
  await assert.rejects(() => documentStore.list(), /could not be read/);
});
