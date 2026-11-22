// reviewFeatures.js — Review tab logic: proofing, comments, track changes, compare, protection.
// Registered at import time (see Layout note).
import Quill from 'quill';
import { createStore } from './featureStore';
import { newId, docText, listRuns } from './editorUtils';

const Parchment = Quill.import('parchment');
const Delta = Quill.import('delta');

const Track = new Parchment.ClassAttributor('track', 'wo-track', {
  scope: Parchment.Scope.INLINE,
  whitelist: ['ins', 'del']
});
const Comment = new Parchment.ClassAttributor('comment', 'wo-comment', {
  scope: Parchment.Scope.INLINE
});
Quill.register(Track, true);
Quill.register(Comment, true);

/* ====================================================================== */
/* State                                                                    */
/* ====================================================================== */

export const LANGUAGES = [
  ['en-US', 'English (United States)'],
  ['en-GB', 'English (United Kingdom)'],
  ['fr-FR', 'French'],
  ['de-DE', 'German'],
  ['es-ES', 'Spanish'],
  ['it-IT', 'Italian'],
  ['pt-PT', 'Portuguese'],
  ['nl-NL', 'Dutch'],
  ['ar-SA', 'Arabic'],
  ['ur-PK', 'Urdu'],
  ['hi-IN', 'Hindi'],
  ['tr-TR', 'Turkish']
];

export const reviewStore = createStore(
  'wordora.review',
  {
    spell: true, // browser spell checking in the page
    lang: 'en-US',
    tracking: false,
    restricted: false, // "Restrict Editing": read-only until switched off
    protectedDoc: false // password protected (see Protect Document)
  },
  ['spell', 'lang']
);

// BACKEND INTEGRATION POINT: comments are kept in localStorage (browser only).
// A real backend should store them with the document so every reader sees them.
export const commentsStore = createStore('wordora.comments', { items: {} });

/* ====================================================================== */
/* Comments                                                                 */
/* ====================================================================== */

export function currentAuthor(session) {
  return (session && (session.fullName || session.username)) || 'Guest';
}

export function addComment(quill, range, text, author) {
  const id = newId('c');
  commentsStore.set((st) => ({
    items: { ...st.items, [id]: { text, author, date: new Date().toISOString(), resolved: false } }
  }));
  quill.formatText(range.index, range.length, 'comment', id, 'user');
  return id;
}

export const listComments = (quill) => listRuns(quill, 'comment');

export function commentsAt(quill, index, length) {
  return listComments(quill).filter((c) => c.index <= index + length && c.index + c.length >= index);
}

export function removeComment(quill, run) {
  quill.formatText(run.index, run.length, 'comment', false, 'user');
  commentsStore.set((st) => {
    const items = { ...st.items };
    delete items[run.value];
    return { items };
  });
}

export function updateComment(id, patch) {
  commentsStore.set((st) => ({ items: { ...st.items, [id]: { ...st.items[id], ...patch } } }));
}

export function stepComment(quill, dir) {
  const list = listComments(quill);
  if (!list.length) return null;
  const r = quill.getSelection(true);
  let target;
  if (dir > 0) target = list.find((c) => c.index > r.index) || list[0];
  else target = [...list].reverse().find((c) => c.index + c.length <= r.index) || list[list.length - 1];
  quill.setSelection(target.index, target.length);
  return target;
}

/* ====================================================================== */
/* Track changes                                                            */
/* ====================================================================== */

export const listChanges = (quill) => listRuns(quill, 'track').map((r) => ({ ...r, type: r.value }));

function pickChanges(quill, all) {
  const changes = listChanges(quill);
  if (all) return changes;
  const r = quill.getSelection(true);
  const hit = changes.filter((c) => c.index <= r.index + r.length && c.index + c.length >= r.index);
  if (hit.length) return hit;
  const next = changes.find((c) => c.index >= r.index) || changes[0];
  return next ? [next] : [];
}

// accept = true keeps insertions / removes deletions; accept = false does the opposite
export function resolveChanges(quill, accept, all) {
  const picked = pickChanges(quill, all);
  if (!picked.length) return 0;
  // bottom to top so earlier indexes stay valid
  [...picked].reverse().forEach((c) => {
    const keepIt = (c.type === 'ins') === accept;
    if (keepIt) quill.formatText(c.index, c.length, 'track', false, 'user');
    else quill.deleteText(c.index, c.length, 'user');
  });
  return picked.length;
}

export function stepChange(quill, dir) {
  const list = listChanges(quill);
  if (!list.length) return null;
  const r = quill.getSelection(true);
  let target;
  if (dir > 0) target = list.find((c) => c.index > r.index + (r.length > 0 ? r.length - 1 : 0)) || list[0];
  else target = [...list].reverse().find((c) => c.index + c.length <= r.index) || list[list.length - 1];
  quill.setSelection(target.index, target.length);
  return target;
}

/* ====================================================================== */
/* Proofing helpers                                                         */
/* ====================================================================== */

export function countWords(text) {
  const clean = text.replace(/￼/g, ' ');
  const words = clean.match(/\S+/g) || [];
  const noSpaces = clean.replace(/\s/g, '').length;
  const paragraphs = clean.split('\n').filter((p) => p.trim()).length;
  const lines = clean.replace(/\n$/, '').split('\n').length;
  return {
    words: words.length,
    chars: clean.replace(/\n/g, '').length,
    charsNoSpaces: noSpaces,
    paragraphs,
    lines: clean.trim() ? lines : 0
  };
}

const ABBREVIATIONS = new Set(['etc', 'e.g', 'i.e', 'vs', 'mr', 'mrs', 'ms', 'dr', 'no', 'fig']);

// Simple writing checks (not a dictionary: the browser's own spell checker handles spelling).
export function checkWriting(text) {
  const issues = [];
  let m;

  const repeat = /\b([A-Za-z']+)\s+\1\b/gi;
  while ((m = repeat.exec(text)) !== null) {
    issues.push({ kind: 'Repeated word', index: m.index, length: m[0].length, fix: m[1], note: `“${m[0]}”` });
  }

  const spaces = /(\S)( {2,})(?=\S)/g;
  while ((m = spaces.exec(text)) !== null) {
    issues.push({ kind: 'Extra spaces', index: m.index + 1, length: m[2].length, fix: ' ', note: 'More than one space in a row' });
  }

  const before = /(\S)( +)([,.;:!?])(?=\s|$)/g;
  while ((m = before.exec(text)) !== null) {
    issues.push({ kind: 'Space before punctuation', index: m.index + 1, length: m[2].length, fix: '', note: `Space before “${m[3]}”` });
  }

  const cap = /([A-Za-z.]+)([.!?])(\s+)([a-z])/g;
  while ((m = cap.exec(text)) !== null) {
    const prev = m[1].replace(/\.$/, '').toLowerCase();
    if (ABBREVIATIONS.has(prev) || prev.length < 2) continue;
    const at = m.index + m[1].length + m[2].length + m[3].length;
    issues.push({ kind: 'Capitalization', index: at, length: 1, fix: m[4].toUpperCase(), note: 'A sentence should start with a capital letter' });
  }

  return issues.sort((a, b) => a.index - b.index);
}

export function applyFix(quill, issue) {
  const fmt = issue.length > 0 ? quill.getFormat(issue.index, 1) : {};
  quill.deleteText(issue.index, issue.length, 'user');
  if (issue.fix) quill.insertText(issue.index, issue.fix, fmt, 'user');
}

// Small built-in word list. BACKEND INTEGRATION POINT: replace lookupSynonyms with a call to a
// real thesaurus service for full coverage.
const THESAURUS = {
  good: ['fine', 'great', 'excellent', 'positive', 'pleasant'],
  bad: ['poor', 'terrible', 'awful', 'inferior', 'harmful'],
  big: ['large', 'huge', 'vast', 'enormous', 'substantial'],
  small: ['little', 'tiny', 'compact', 'minor', 'slight'],
  happy: ['glad', 'joyful', 'cheerful', 'content', 'delighted'],
  sad: ['unhappy', 'sorrowful', 'downcast', 'gloomy', 'miserable'],
  fast: ['quick', 'rapid', 'swift', 'speedy', 'brisk'],
  slow: ['gradual', 'unhurried', 'sluggish', 'leisurely', 'delayed'],
  important: ['significant', 'essential', 'vital', 'crucial', 'key'],
  easy: ['simple', 'effortless', 'straightforward', 'painless', 'basic'],
  hard: ['difficult', 'tough', 'challenging', 'demanding', 'firm'],
  help: ['assist', 'support', 'aid', 'back', 'serve'],
  show: ['display', 'present', 'reveal', 'demonstrate', 'exhibit'],
  make: ['create', 'build', 'produce', 'form', 'construct'],
  use: ['employ', 'apply', 'utilize', 'operate', 'exercise'],
  say: ['state', 'declare', 'mention', 'express', 'remark'],
  get: ['obtain', 'receive', 'acquire', 'gain', 'fetch'],
  think: ['believe', 'consider', 'suppose', 'reckon', 'assume'],
  start: ['begin', 'commence', 'launch', 'initiate', 'open'],
  end: ['finish', 'conclude', 'complete', 'close', 'stop'],
  old: ['aged', 'ancient', 'elderly', 'former', 'outdated'],
  new: ['fresh', 'modern', 'recent', 'novel', 'original'],
  smart: ['clever', 'intelligent', 'bright', 'wise', 'sharp'],
  begin: ['start', 'commence', 'launch', 'open', 'initiate'],
  buy: ['purchase', 'acquire', 'obtain', 'procure', 'get'],
  change: ['alter', 'modify', 'adjust', 'revise', 'transform'],
  problem: ['issue', 'difficulty', 'trouble', 'obstacle', 'complication'],
  idea: ['concept', 'notion', 'thought', 'plan', 'suggestion'],
  very: ['extremely', 'highly', 'really', 'greatly', 'remarkably'],
  nice: ['pleasant', 'kind', 'lovely', 'agreeable', 'delightful']
};

export function lookupSynonyms(word) {
  return THESAURUS[String(word).trim().toLowerCase()] || [];
}

// the word under the caret / the selected text
export function wordAtCursor(quill) {
  const r = quill.getSelection(true);
  if (r.length > 0) return { index: r.index, length: r.length, word: quill.getText(r.index, r.length).trim() };
  const text = docText(quill);
  let s = r.index;
  let e = r.index;
  const isWord = (ch) => /[A-Za-z'’-]/.test(ch || '');
  while (s > 0 && isWord(text[s - 1])) s--;
  while (e < text.length && isWord(text[e])) e++;
  return { index: s, length: e - s, word: text.slice(s, e) };
}

// BACKEND INTEGRATION POINT: translation needs a translation service.
// Replace the body with a call to your backend; it must return the translated string.
export async function translateText(text, targetLang) { // eslint-disable-line no-unused-vars
  throw new Error('NOT_CONNECTED');
}

/* ====================================================================== */
/* Compare                                                                  */
/* ====================================================================== */

// Word-by-word comparison of two texts. Returns [{ type: 'same' | 'add' | 'del', text }].
export function diffTexts(oldText, newText) {
  const tokenize = (t) => t.split(/(\s+)/).filter((x) => x !== '');
  let a = tokenize(oldText);
  let b = tokenize(newText);

  if (a.length * b.length > 6_000_000) {
    // very large documents: compare line by line instead
    a = oldText.split(/(\n)/).filter((x) => x !== '');
    b = newText.split(/(\n)/).filter((x) => x !== '');
    if (a.length * b.length > 6_000_000) return null;
  }

  const n = a.length;
  const m = b.length;
  const w = m + 1;
  const table = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * w + j] = a[i] === b[j]
        ? table[(i + 1) * w + j + 1] + 1
        : Math.max(table[(i + 1) * w + j], table[i * w + j + 1]);
    }
  }

  const out = [];
  const push = (type, text) => {
    const last = out[out.length - 1];
    if (last && last.type === type) last.text += text;
    else out.push({ type, text });
  };

  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { push('same', a[i]); i++; j++; }
    else if (table[(i + 1) * w + j] >= table[i * w + j + 1]) { push('del', a[i]); i++; }
    else { push('add', b[j]); j++; }
  }
  while (i < n) push('del', a[i++]);
  while (j < m) push('add', b[j++]);
  return out;
}

/* ====================================================================== */
/* Document protection (browser only)                                       */
/* ====================================================================== */

// BACKEND INTEGRATION POINT: this only locks the document in THIS browser. Real protection
// (so other people / devices cannot edit) has to be enforced by the server.
const protectKey = () => 'wordora.protect:' + window.location.pathname;

export function readProtection() {
  try {
    return JSON.parse(localStorage.getItem(protectKey()) || 'null');
  } catch {
    return null;
  }
}

async function sha256(text) {
  if (!window.crypto || !window.crypto.subtle) throw new Error('This browser cannot protect documents here (it needs HTTPS or localhost).');
  const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function protectDocument(password) {
  const salt = newId('p');
  const hash = await sha256(salt + password);
  localStorage.setItem(protectKey(), JSON.stringify({ salt, hash }));
  reviewStore.set({ protectedDoc: true });
}

export async function unprotectDocument(password) {
  const saved = readProtection();
  if (!saved) { reviewStore.set({ protectedDoc: false }); return true; }
  if ((await sha256(saved.salt + password)) !== saved.hash) return false;
  localStorage.removeItem(protectKey());
  reviewStore.set({ protectedDoc: false });
  return true;
}

/* ====================================================================== */
/* Editor hooks                                                             */
/* ====================================================================== */

export function setupReviewFeatures(quill) {
  if (!quill || quill.__woReviewSetup) return;
  quill.__woReviewSetup = true;

  reviewStore.set({ tracking: false, restricted: false, protectedDoc: !!readProtection() });

  let busy = false; // our own edits (marking changes) must not be tracked again
  let reverting = false;

  const apply = () => {
    const s = reviewStore.get();
    const locked = s.restricted || s.protectedDoc;
    quill.root.setAttribute('spellcheck', String(s.spell));
    quill.root.setAttribute('lang', s.lang);
    quill.root.classList.toggle('wo-locked', locked);
    quill.root.classList.toggle('wo-tracking', s.tracking);
    quill.enable(!locked);
  };
  reviewStore.subscribe(apply);
  apply();

  quill.on('text-change', (delta, oldContents, source) => {
    if (source !== 'user' || busy || reverting) return;
    const s = reviewStore.get();

    // Read-only: undo anything the user managed to do (typing, pasting, ribbon formatting).
    if (s.restricted || s.protectedDoc) {
      reverting = true;
      quill.setContents(oldContents, 'silent');
      quill.emitter.emit('text-change', new Delta(), quill.getContents(), 'api');
      reverting = false;
      return;
    }

    if (!s.tracking) return;

    // Track Changes: everything newly typed / pasted becomes a tracked insertion.
    const marks = [];
    let idx = 0;
    delta.ops.forEach((op) => {
      if (op.retain !== undefined) {
        idx += typeof op.retain === 'number' ? op.retain : 1;
      } else if (op.insert !== undefined) {
        const len = typeof op.insert === 'string' ? op.insert.length : 1;
        if (typeof op.insert === 'string' && !(op.attributes && op.attributes.track)) marks.push([idx, len]);
        idx += len;
      }
    });
    if (!marks.length) return;

    busy = true;
    try {
      marks.forEach(([i, l]) => quill.formatText(i, l, 'track', 'ins', 'user'));
    } finally {
      busy = false;
    }
  });

  // Track Changes: Backspace / Delete mark text as deleted instead of removing it.
  const isDeleted = (i) => quill.getFormat(i, 1).track === 'del';
  const isPlainText = (i) => {
    const op = quill.getContents(i, 1).ops[0];
    return op && typeof op.insert === 'string' && op.insert !== '\n';
  };

  const markRange = (index, length) => {
    // text that was itself a tracked insertion is simply removed; other text is marked deleted
    busy = true;
    try {
      const ops = quill.getContents(index, length).ops;
      let pos = index;
      const segments = [];
      ops.forEach((op) => {
        const len = typeof op.insert === 'string' ? op.insert.length : 1;
        if (typeof op.insert === 'string') {
          const own = op.attributes && op.attributes.track === 'ins';
          segments.push({ pos, len, own });
        }
        pos += len;
      });
      for (let k = segments.length - 1; k >= 0; k--) {
        const seg = segments[k];
        if (seg.own) quill.deleteText(seg.pos, seg.len, 'user');
        else quill.formatText(seg.pos, seg.len, 'track', 'del', 'user');
      }
    } finally {
      busy = false;
    }
  };

  const tracking = () => {
    const s = reviewStore.get();
    return s.tracking && !s.restricted && !s.protectedDoc;
  };

  quill.keyboard.addBinding({ key: 'Backspace', collapsed: true }, (range) => {
    if (!tracking() || range.index < 1) return true;
    let i = range.index - 1;
    while (i >= 0 && isPlainText(i) && isDeleted(i)) i--; // step over text already marked deleted
    if (i < 0 || !isPlainText(i)) {
      if (i >= 0) return true; // line break / embed: normal behaviour
      quill.setSelection(0, 0, 'silent');
      return false;
    }
    markRange(i, 1);
    quill.setSelection(i, 0, 'silent');
    return false;
  });

  quill.keyboard.addBinding({ key: 'Delete', collapsed: true }, (range) => {
    if (!tracking()) return true;
    let i = range.index;
    const total = quill.getLength() - 1;
    while (i < total && isPlainText(i) && isDeleted(i)) i++;
    if (i >= total || !isPlainText(i)) {
      if (i < total) return true;
      return false;
    }
    markRange(i, 1);
    quill.setSelection(i + 1, 0, 'silent');
    return false;
  });

  ['Backspace', 'Delete'].forEach((name) => {
    quill.keyboard.addBinding({ key: name, collapsed: false }, (range) => {
      if (!tracking()) return true;
      markRange(range.index, range.length);
      quill.setSelection(range.index + range.length, 0, 'silent');
      return false;
    });
  });

  // our bindings must run before Quill's own (same technique as the #reference blot)
  ['Backspace', 'Delete'].forEach((name) => {
    const key = quill.keyboard.bindings[name] ? name : name === 'Backspace' ? 8 : 46;
    const list = quill.keyboard.bindings[key];
    if (list && list.length > 2) {
      const mine = list.splice(list.length - 2, 2); // the two bindings added just above
      list.unshift(...mine);
    }
  });
}
