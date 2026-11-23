// mailingFeatures.js — Mailings tab logic: recipient list, merge fields, preview, merge output.
//
// A merge field is an inline embed (like the #cell references): the document stores only the
// field NAME, and the text shown on screen is either «Name» or, in Preview Results, the value
// of the current record. Registered at import time (see Layout note).
import Quill from 'quill';
import { createStore } from './featureStore';

const Embed = Quill.import('blots/embed');
const Delta = Quill.import('delta');

class MergeFieldBlot extends Embed {
  static blotName = 'mergefield';
  static tagName = 'span';
  static className = 'wo-mergefield';

  static create(value) {
    const node = super.create();
    const name = String((value && value.name) || '');
    node.dataset.field = name;
    node.textContent = '«' + name + '»';
    return node;
  }

  static value(node) {
    return { name: node.dataset.field };
  }
}

Quill.register({ 'formats/mergefield': MergeFieldBlot }, true);

/* ---------------- recipient data ---------------- */

export const SAMPLE_COLUMNS = ['First Name', 'Last Name', 'Address', 'City', 'Email'];
export const SAMPLE_ROWS = [
  { 'First Name': 'Ayesha', 'Last Name': 'Khan', Address: '12 Garden Road', City: 'Lahore', Email: 'ayesha@example.com' },
  { 'First Name': 'Omar', 'Last Name': 'Malik', Address: '45 Mall Road', City: 'Karachi', Email: 'omar@example.com' },
  { 'First Name': 'Sara', 'Last Name': 'Ahmed', Address: '7 Blue Area', City: 'Islamabad', Email: 'sara@example.com' }
];

// BACKEND INTEGRATION POINT: the recipient list is kept in localStorage (browser only).
// A real mail-merge backend would load / save the list (and the data source) here.
export const mailStore = createStore(
  'wordora.mailmerge',
  {
    columns: SAMPLE_COLUMNS,
    rows: [],
    index: 0, // position in the list of ACTIVE records (after the rule is applied)
    preview: false,
    mergeType: 'letters',
    rule: { field: '', cond: 'empty', value: '' }
  },
  ['columns', 'rows', 'mergeType', 'rule']
);

export const MERGE_TYPES = {
  letters: 'Letters',
  email: 'E-mail Messages',
  envelopes: 'Envelopes',
  labels: 'Labels',
  directory: 'Directory',
  normal: 'Normal Word Document'
};

export function activeRecords(state = mailStore.get()) {
  const { rows, rule } = state;
  if (!rule || !rule.field) return rows;
  return rows.filter((r) => {
    const v = String(r[rule.field] ?? '');
    if (rule.cond === 'empty') return v.trim() !== '';
    return v !== rule.value;
  });
}

export function currentRecord(state = mailStore.get()) {
  const list = activeRecords(state);
  if (!list.length) return null;
  return list[Math.max(0, Math.min(state.index, list.length - 1))];
}

export function moveRecord(step) {
  const st = mailStore.get();
  const total = activeRecords(st).length;
  if (!total) return false;
  mailStore.set({ index: Math.max(0, Math.min(total - 1, st.index + step)) });
  return true;
}

export function setRecipients(columns, rows) {
  mailStore.set({ columns, rows, index: 0 });
}

/* ---------------- CSV (import / export in the browser, no server) ---------------- */

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const src = String(text).replace(/^\uFEFF/, '');

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = ''; rows.push(row); row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

export function csvToRecipients(text) {
  const table = parseCsv(text);
  if (table.length < 2) return null;
  const columns = table[0].map((h, i) => h.trim() || `Column ${i + 1}`);
  const rows = table.slice(1).map((r) => {
    const rec = {};
    columns.forEach((c, i) => { rec[c] = (r[i] ?? '').trim(); });
    return rec;
  });
  return { columns, rows };
}

export function recipientsToCsv(columns, rows) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [columns.map(esc).join(','), ...rows.map((r) => columns.map((c) => esc(r[c])).join(','))].join('\n');
}

/* ---------------- templates with «fields» ---------------- */

const FIELD_RE = /«([^»]+)»/g;

export function splitTemplate(text) {
  const parts = [];
  let last = 0;
  let m;
  FIELD_RE.lastIndex = 0;
  while ((m = FIELD_RE.exec(text)) !== null) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ field: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

// Insert text that may contain «Field» markers; returns the index after the inserted content.
export function insertTemplate(quill, index, text, formats) {
  let idx = index;
  splitTemplate(text).forEach((p) => {
    if (p.field !== undefined) {
      quill.insertEmbed(idx, 'mergefield', { name: p.field }, 'user');
      idx += 1;
    } else {
      quill.insertText(idx, p.text, formats || {}, 'user');
      idx += p.text.length;
    }
  });
  return idx;
}

export function insertMergeFieldAtCursor(quill, name) {
  const r = quill.getSelection(true);
  if (r.length > 0) quill.deleteText(r.index, r.length, 'user');
  quill.insertEmbed(r.index, 'mergefield', { name }, 'user');
  quill.setSelection(r.index + 1, 0, 'silent');
  quill.focus();
}

// find a column by loose name ("first name", "FirstName", "first_name" ...)
export function findColumn(columns, ...wanted) {
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const w = wanted.map(norm);
  return columns.find((c) => w.includes(norm(c))) || null;
}

/* ---------------- preview ---------------- */

export function refreshMergeFields(quill) {
  const st = mailStore.get();
  const rec = st.preview ? currentRecord(st) : null;

  quill.root.querySelectorAll('.wo-mergefield').forEach((chip) => {
    const name = chip.dataset.field;
    const body = chip.querySelector('span[contenteditable="false"]') || chip;
    const hasValue = rec && st.columns.includes(name);
    const text = hasValue ? String(rec[name] ?? '') || ' ' : '«' + name + '»';

    if (body.textContent !== text) body.textContent = text;
    chip.classList.toggle('wo-mergefield-preview', !!hasValue);
    chip.classList.toggle('wo-mergefield-missing', !!rec && !hasValue);
  });
}

export function setupMailingFeatures(quill) {
  if (!quill || quill.__woMailSetup) return;
  quill.__woMailSetup = true;

  let raf = null;
  const schedule = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = null; refreshMergeFields(quill); });
  };

  mailStore.subscribe(schedule);
  quill.on('text-change', schedule);
  setTimeout(() => refreshMergeFields(quill), 0);
}

/* ---------------- merge output ---------------- */

function valueFor(rec, name) {
  return rec && Object.prototype.hasOwnProperty.call(rec, name) ? String(rec[name] ?? '') : '«' + name + '»';
}

// The whole document repeated once per active record, fields replaced by the record's values.
export function buildMergedDelta(quill, type) {
  const records = activeRecords();
  const source = quill.getContents().ops;
  const out = new Delta();

  records.forEach((rec, i) => {
    source.forEach((op) => {
      if (op.insert && typeof op.insert === 'object' && op.insert.mergefield) {
        out.insert(valueFor(rec, op.insert.mergefield.name), op.attributes);
      } else {
        out.push(op);
      }
    });
    if (i < records.length - 1 && type !== 'directory') out.insert({ pageBreak: true });
  });
  return { delta: out, count: records.length };
}

export function recordText(quill, rec) {
  return quill
    .getContents()
    .ops.map((op) => {
      if (typeof op.insert === 'string') return op.insert;
      if (op.insert && op.insert.mergefield) return valueFor(rec, op.insert.mergefield.name);
      return '';
    })
    .join('');
}

export function mergedPlainText(quill, type) {
  const sep = type === 'directory' ? '\n' : '\n\n' + '-'.repeat(40) + '\n\n';
  return activeRecords().map((rec) => recordText(quill, rec)).join(sep);
}

export function mailtoFor(quill, rec, columns) {
  const col = findColumn(columns, 'email', 'e-mail', 'emailaddress');
  const to = col ? String(rec[col] || '') : '';
  const body = recordText(quill, rec).slice(0, 1800);
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent('Mail merge')}&body=${encodeURIComponent(body)}`;
}
