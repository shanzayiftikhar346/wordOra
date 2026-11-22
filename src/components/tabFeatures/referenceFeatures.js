// referenceFeatures.js — References tab logic: Table of Contents, footnotes/endnotes,
// citations + bibliography, captions, table of figures, cross-references.
//
// Everything is stored IN the document as formatted text (class attributors), so it is saved
// and reloaded with the normal document HTML. Registered at import time (see Layout note).
import Quill from 'quill';
import { createStore } from './featureStore';
import { newId, getLinesWith } from './editorUtils';

const Parchment = Quill.import('parchment');
const Delta = Quill.import('delta');

const TocLine = new Parchment.ClassAttributor('toc', 'wo-toc', { scope: Parchment.Scope.BLOCK });
const NoteLine = new Parchment.ClassAttributor('noteline', 'wo-noteline', { scope: Parchment.Scope.BLOCK });
const NoteRef = new Parchment.ClassAttributor('noteref', 'wo-noteref', { scope: Parchment.Scope.INLINE });
const CaptionLine = new Parchment.ClassAttributor('caption', 'wo-caption', { scope: Parchment.Scope.BLOCK });
[TocLine, NoteLine, NoteRef, CaptionLine].forEach((a) => Quill.register(a, true));

/* ====================================================================== */
/* Table of Contents                                                        */
/* ====================================================================== */

export function getHeadings(quill, maxLevel) {
  const out = [];
  quill.getLines().forEach((line) => {
    const m = /^H([1-6])$/.exec(line.domNode.tagName);
    if (!m || line.domNode.className.includes('wo-toc-')) return;
    const level = parseInt(m[1], 10);
    const text = line.domNode.textContent.trim();
    if (level <= maxLevel && text) out.push({ level, text, index: quill.getIndex(line) });
  });
  return out;
}

function tocText(quill, levels, pages, pageOf) {
  const rows = getHeadings(quill, levels).map((h) => {
    const indent = '    '.repeat(h.level - 1);
    if (!pages) return indent + h.text + '\n';
    const page = String(pageOf(h.index));
    const dots = '.'.repeat(Math.max(3, 74 - indent.length - h.text.length - page.length));
    return `${indent}${h.text} ${dots} ${page}\n`;
  });
  return rows;
}

function findToc(quill) {
  const lines = getLinesWith(quill, 'wo-toc');
  if (!lines.length) return null;
  let length = lines[0].length;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].index === lines[i - 1].index + lines[i - 1].length) length += lines[i].length;
    else break;
  }
  return { index: lines[0].index, length, value: lines[0].value };
}

const TOC_TITLE = 'Table of Contents\n';

function writeToc(quill, index, oldLength, value, rows) {
  const levels = parseInt(value, 10) || 3;
  const text = TOC_TITLE + rows.join('');
  void levels;
  if (oldLength > 0) quill.deleteText(index, oldLength, 'user');
  quill.insertText(index, text, 'user');
  quill.formatLine(index, text.length - 1, 'toc', value, 'user');
  quill.formatText(index, TOC_TITLE.length - 1, { bold: true, size: '16pt' }, 'user');
}

// Re-reads the headings and rewrites the table. Repeats because the table itself changes how
// many pages the document has (page numbers can shift once); stops as soon as it is stable.
export function refreshToc(quill, pageOf) {
  const found = findToc(quill);
  if (!found) return false;
  const levels = parseInt(found.value, 10) || 3;
  const pages = found.value.endsWith('p');
  let { index, length } = found;

  for (let pass = 0; pass < 3; pass++) {
    const text = TOC_TITLE + tocText(quill, levels, pages, pageOf).join('');
    if (quill.getText(index, length) === text) break;
    writeToc(quill, index, length, found.value, tocText(quill, levels, pages, pageOf));
    length = text.length;
  }
  return true;
}

// Returns 'noheadings' when there is nothing to list.
export function insertToc(quill, { levels, pages }, pageOf) {
  if (!getHeadings(quill, levels).length) return 'noheadings';
  const range = quill.getSelection(true);
  const [line, offset] = quill.getLine(range.index);
  const start = line ? range.index - offset : range.index;

  const existing = findToc(quill);
  const value = `${levels}${pages ? 'p' : 'n'}`;
  if (existing) {
    // replace the old table
    writeToc(quill, existing.index, existing.length, value, tocText(quill, levels, pages, pageOf));
  } else {
    writeToc(quill, start, 0, value, tocText(quill, levels, pages, pageOf));
  }
  refreshToc(quill, pageOf);
  return 'ok';
}

/* ====================================================================== */
/* Footnotes and endnotes                                                   */
/* ====================================================================== */
// A note = a superscript marker in the text + a numbered line at the end of the document.
// Both carry the same note id, and numbers are recalculated from the order of the markers.

const roman = (n) => {
  const map = [[10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
  let out = '';
  let rest = n;
  map.forEach(([v, s]) => { while (rest >= v) { out += s; rest -= v; } });
  return out || String(n);
};

const noteLabel = (kind, n) => (kind === 'e' ? roman(n) : String(n));

export function renumberNotes(quill) {
  const ops = quill.getContents().ops;
  const counters = { f: 0, e: 0 };
  const labels = new Map();

  // markers in the text (superscript) decide the numbers
  ops.forEach((op) => {
    const id = op.attributes && op.attributes.noteref;
    if (id && op.attributes.script === 'super' && !labels.has(id)) {
      const kind = id[0];
      counters[kind] = (counters[kind] || 0) + 1;
      labels.set(id, noteLabel(kind, counters[kind]));
    }
  });

  const diff = new Delta();
  let changed = false;
  ops.forEach((op) => {
    const len = typeof op.insert === 'string' ? op.insert.length : 1;
    const id = op.attributes && op.attributes.noteref;
    if (id && typeof op.insert === 'string') {
      const label = labels.get(id) || '?';
      const next = op.attributes.script === 'super' ? label : `${label}. `;
      if (next !== op.insert) {
        diff.delete(len).insert(next, op.attributes);
        changed = true;
        return;
      }
    }
    diff.retain(len);
  });
  if (changed) quill.updateContents(diff, 'user');
}

export function insertNote(quill, kind, text) {
  const range = quill.getSelection(true);
  const id = kind + newId('').slice(0, 9);

  quill.insertText(range.index, '0', { noteref: id, script: 'super' }, 'user');
  quill.setSelection(range.index + 1, 0, 'silent');

  // the note itself goes at the end of the document
  const end = quill.getLength() - 1;
  const lastLine = quill.getLine(end)[0];
  const needBreak = lastLine && lastLine.length() > 1; // last line has text
  const prefix = needBreak ? '\n' : '';
  quill.insertText(end, prefix, 'user');
  const lineStart = end + prefix.length;
  quill.insertText(lineStart, '0. ', { noteref: id }, 'user');
  quill.insertText(lineStart + 3, text, 'user');
  quill.formatLine(lineStart, 1, 'noteline', id, 'user');
  quill.formatText(lineStart, 3 + text.length, { size: '10pt' }, 'user');

  renumberNotes(quill);
  quill.setSelection(range.index + 1, 0, 'silent');
  quill.focus();
}

export function nextNote(quill, kind) {
  const cursor = quill.getSelection(true).index;
  const refs = [];
  let idx = 0;
  quill.getContents().ops.forEach((op) => {
    const len = typeof op.insert === 'string' ? op.insert.length : 1;
    const id = op.attributes && op.attributes.noteref;
    if (id && id[0] === kind && op.attributes.script === 'super') refs.push({ index: idx, length: len });
    idx += len;
  });
  if (!refs.length) return false;
  const target = refs.find((r) => r.index > cursor) || refs[0];
  quill.setSelection(target.index, target.length);
  return true;
}

/* ====================================================================== */
/* Sources, citations, bibliography                                         */
/* ====================================================================== */

// BACKEND INTEGRATION POINT: the source list is kept in localStorage. A real backend should
// store it with the document (or the user) and load it here.
export const sourcesStore = createStore('wordora.sources', { items: [] });

export const SOURCE_TYPES = ['Book', 'Journal Article', 'Website', 'Report', 'Other'];

const surname = (author) => {
  const a = (author || '').trim();
  if (!a) return 'Unknown';
  return a.includes(',') ? a.split(',')[0].trim() : a.split(/\s+/).slice(-1)[0];
};

export const citationText = (s) => `(${surname(s.author)}, ${s.year || 'n.d.'})`;

export function bibliographyEntry(s) {
  const parts = [];
  parts.push(s.author ? `${s.author}.` : '');
  parts.push(`(${s.year || 'n.d.'}).`);
  parts.push(s.title ? `${s.title}.` : '');
  if (s.publisher) parts.push(`${s.publisher}.`);
  if (s.url) parts.push(s.url);
  return parts.filter(Boolean).join(' ');
}

export function addSource(src) {
  const item = { id: newId('s'), type: 'Book', author: '', title: '', year: '', publisher: '', url: '', ...src };
  sourcesStore.set((st) => ({ items: [...st.items, item] }));
  return item;
}

export function removeSource(id) {
  sourcesStore.set((st) => ({ items: st.items.filter((s) => s.id !== id) }));
}

export function insertBibliography(quill, heading) {
  const items = sourcesStore.get().items.slice().sort((a, b) =>
    surname(a.author).localeCompare(surname(b.author))
  );
  if (!items.length) return false;
  const range = quill.getSelection(true);
  const [line, offset] = quill.getLine(range.index);
  const start = line ? range.index - offset : range.index;
  const text = heading + '\n' + items.map(bibliographyEntry).join('\n') + '\n';
  quill.insertText(start, text, 'user');
  quill.formatLine(start, heading.length, 'header', 1, 'user');
  quill.focus();
  return true;
}

/* ====================================================================== */
/* Captions, table of figures, cross-references                             */
/* ====================================================================== */

export const CAPTION_LABELS = ['Figure', 'Table', 'Equation'];

export function listCaptions(quill, label) {
  return getLinesWith(quill, 'wo-caption')
    .filter((c) => !label || c.value === label)
    .map((c) => ({
      label: c.value,
      index: c.index,
      length: c.length,
      text: c.line.domNode.textContent.trim()
    }));
}

export function renumberCaptions(quill) {
  const counters = {};
  const lines = getLinesWith(quill, 'wo-caption');
  // go from the bottom so earlier indexes stay valid
  const planned = lines.map((c) => {
    counters[c.value] = (counters[c.value] || 0) + 1;
    return { ...c, n: counters[c.value] };
  });
  planned.reverse().forEach((c) => {
    const text = c.line.domNode.textContent;
    const m = new RegExp('^' + c.value + ' \\d+').exec(text);
    const want = `${c.value} ${c.n}`;
    if (m && m[0] !== want) {
      quill.deleteText(c.index, m[0].length, 'user');
      quill.insertText(c.index, want, 'user');
    }
  });
}

export function insertCaption(quill, label, title) {
  const range = quill.getSelection(true);
  const [line, offset] = quill.getLine(range.index);
  const lineStart = line ? range.index - offset : range.index;
  const lineEnd = line ? lineStart + line.length() : range.index;
  const docEnd = quill.getLength();

  const text = `${label} 0${title ? ': ' + title : ''}`;
  let at = lineEnd;
  let toInsert = text + '\n';
  if (lineEnd >= docEnd) {
    at = docEnd - 1;
    toInsert = '\n' + text;
  }
  quill.insertText(at, toInsert, 'user');
  const captionStart = at + (toInsert.startsWith('\n') ? 1 : 0);
  quill.formatLine(captionStart, 1, 'caption', label, 'user');
  renumberCaptions(quill);
  quill.setSelection(captionStart, 0, 'silent');
  quill.focus();
}

export function insertTableOfFigures(quill, label, pageOf) {
  const caps = listCaptions(quill, label);
  if (!caps.length) return false;
  const range = quill.getSelection(true);
  const [line, offset] = quill.getLine(range.index);
  const start = line ? range.index - offset : range.index;
  const text = caps
    .map((c) => {
      const page = String(pageOf(c.index));
      const dots = '.'.repeat(Math.max(3, 74 - c.text.length - page.length));
      return `${c.text} ${dots} ${page}\n`;
    })
    .join('');
  quill.insertText(start, text, 'user');
  quill.focus();
  return true;
}

export function insertCrossReference(quill, caption, what, pageOf) {
  const range = quill.getSelection(true);
  const m = new RegExp('^' + caption.label + ' \\d+').exec(caption.text);
  let text = caption.text;
  if (what === 'label' && m) text = m[0];
  if (what === 'page') text = `page ${pageOf(caption.index)}`;
  if (range.length > 0) quill.deleteText(range.index, range.length, 'user');
  quill.insertText(range.index, text, 'user');
  quill.setSelection(range.index + text.length, 0);
  quill.focus();
}

/* ====================================================================== */
/* Researcher                                                               */
/* ====================================================================== */

// BACKEND INTEGRATION POINT: Researcher needs a search / reference service.
// Replace this with a call to the backend and return [{ title, source, url, snippet }].
export async function searchResearchSources(query) { // eslint-disable-line no-unused-vars
  return [];
}
