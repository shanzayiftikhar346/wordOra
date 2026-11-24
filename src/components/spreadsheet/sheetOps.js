// sheetOps.js
// Operations on the data of a sheet, as plain functions that never change what they
// are given and return new data. There is no React or browser code here, so they are
// tested directly with `npm run test:sheetops`.
//
// A sheet's cells are an object such as { A1: "10", B1: "=A1*2" }.

import { createCalculator, nameToCol, colToName } from './formulaEngine.js';

const toAddress = (row, col) => colToName(col) + (row + 1);

export function parseAddress(addr) {
  const m = /^([A-Za-z]{1,3})([0-9]{1,4})$/.exec(addr);
  if (!m) return null;
  return { col: nameToCol(m[1]), row: parseInt(m[2], 10) - 1 };
}

const isFormula = (raw) => typeof raw === 'string' && raw.trimStart()[0] === '=';

/* ---------------- rewriting the references inside a formula ---------------- */

// Matches A1, $A$1, A1:B2 (not inside quotes, not part of a longer word or a function name)
const REF = /(?<![A-Za-z0-9_.])(\$?)([A-Za-z]{1,3})(\$?)(\d{1,4})(?::(\$?)([A-Za-z]{1,3})(\$?)(\d{1,4}))?(?![A-Za-z0-9_(])/g;

// Calls change(ref) for every reference in a formula and puts its answer in the text.
// ref: { a: { col, row, colAbs, rowAbs }, b?: same }. Answer: the new ref, or null for #REF!.
function rewriteRefs(raw, change) {
  if (!isFormula(raw)) return raw;

  const parts = raw.split(/("(?:[^"]|"")*")/); // odd parts are text in quotes: left alone
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(REF, (_m, ca, cn, ra, rn, cb, cn2, rb, rn2) => {
      const a = { colAbs: ca === '$', col: nameToCol(cn), rowAbs: ra === '$', row: parseInt(rn, 10) - 1 };
      const ref = cn2
        ? { a, b: { colAbs: cb === '$', col: nameToCol(cn2), rowAbs: rb === '$', row: parseInt(rn2, 10) - 1 } }
        : { a };
      const out = change(ref);
      if (!out) return '#REF!';

      const text = (p) => `${p.colAbs ? '$' : ''}${colToName(p.col)}${p.rowAbs ? '$' : ''}${p.row + 1}`;
      return out.b ? `${text(out.a)}:${text(out.b)}` : text(out.a);
    });
  }
  return parts.join('');
}

// A formula moved or copied by (dRow, dCol): relative references move with it, $absolute ones stay
export function shiftFormula(raw, dRow, dCol) {
  return rewriteRefs(raw, (ref) => {
    const move = (p) => ({ ...p, col: p.colAbs ? p.col : p.col + dCol, row: p.rowAbs ? p.row : p.row + dRow });
    const out = { a: move(ref.a), ...(ref.b ? { b: move(ref.b) } : {}) };
    const bad = (p) => p.col < 0 || p.row < 0;
    return bad(out.a) || (out.b && bad(out.b)) ? null : out;
  });
}

// Where a line (row or column) number goes when `count` lines are inserted / deleted at `index`.
// Single reference: a number, or null if its line was deleted.
// Range: [first, last] or null if the whole range was deleted.
function moveLine(n, index, count) {
  if (count > 0) return n >= index ? n + count : n;
  const gone = -count;
  if (n >= index && n < index + gone) return null;
  return n >= index + gone ? n - gone : n;
}

function moveRangeLines(first, last, index, count) {
  if (count > 0) {
    if (first >= index) return [first + count, last + count];
    if (last >= index) return [first, last + count]; // inserting inside a range makes it longer
    return [first, last];
  }
  const gone = -count;
  const end = index + gone - 1; // last deleted line
  if (first >= index && last <= end) return null;
  const f = first < index ? first : first <= end ? index : first - gone;
  const l = last < index ? last : last <= end ? index - 1 : last - gone;
  return [f, l];
}

// What a formula looks like after rows (axis "row") or columns (axis "col") are inserted
// (count > 0) or deleted (count < 0) at index
export function adjustFormula(raw, axis, index, count) {
  return rewriteRefs(raw, (ref) => {
    if (!ref.b) {
      const moved = moveLine(ref.a[axis], index, count);
      return moved === null ? null : { a: { ...ref.a, [axis]: moved } };
    }
    const lo = Math.min(ref.a[axis], ref.b[axis]);
    const hi = Math.max(ref.a[axis], ref.b[axis]);
    const moved = moveRangeLines(lo, hi, index, count);
    if (!moved) return null;
    const flip = ref.a[axis] > ref.b[axis];
    return {
      a: { ...ref.a, [axis]: flip ? moved[1] : moved[0] },
      b: { ...ref.b, [axis]: flip ? moved[0] : moved[1] }
    };
  });
}

/* ---------------- inserting and deleting rows and columns ---------------- */

// Moves every cell and fixes every formula. axis: "row" | "col". count > 0 inserts, count < 0 deletes.
function changeLines(sheet, axis, index, count) {
  const cells = {};
  for (const [addr, raw] of Object.entries(sheet.cells)) {
    const at = parseAddress(addr);
    if (!at) continue;
    const moved = moveLine(at[axis], index, count);
    if (moved === null) continue; // the cell was in a deleted line
    const row = axis === 'row' ? moved : at.row;
    const col = axis === 'col' ? moved : at.col;
    cells[toAddress(row, col)] = adjustFormula(raw, axis, index, count);
  }
  return cells;
}

const sizeKey = (axis) => (axis === 'row' ? 'rows' : 'cols');

function changeLineSizes(map, index, count) {
  // row heights / column widths and hidden lines follow their rows / columns
  const out = {};
  for (const [key, value] of Object.entries(map || {})) {
    const moved = moveLine(Number(key), index, count);
    if (moved !== null) out[moved] = value;
  }
  return out;
}

// limits: { rows, cols } the largest the sheet may become
export function insertLines(sheet, axis, index, count = 1, limits = { rows: 200, cols: 52 }) {
  const grow = Math.min(count, limits[sizeKey(axis)] - sheet[sizeKey(axis)]);
  if (grow < 1) throw new Error(`The sheet cannot have more than ${limits[sizeKey(axis)]} ${axis === 'row' ? 'rows' : 'columns'}.`);
  return {
    ...sheet,
    [sizeKey(axis)]: sheet[sizeKey(axis)] + grow,
    cells: changeLines(sheet, axis, index, grow)
  };
}

export function deleteLines(sheet, axis, index, count = 1) {
  const total = sheet[sizeKey(axis)];
  if (index < 0 || index >= total) throw new Error('That row or column does not exist.');
  const gone = Math.min(count, total - index);
  if (gone >= total) throw new Error('A sheet needs at least one row and one column.');
  return {
    ...sheet,
    [sizeKey(axis)]: total - gone,
    cells: changeLines(sheet, axis, index, -gone)
  };
}

export { changeLineSizes };

// Moves any per-cell data kept by address (such as formats) like changeLines moves cells,
// but without touching formulas. count > 0 inserts, count < 0 deletes.
export function moveKeys(map, axis, index, count) {
  const out = {};
  for (const [addr, value] of Object.entries(map || {})) {
    const at = parseAddress(addr);
    if (!at) continue;
    const moved = moveLine(at[axis], index, count);
    if (moved === null) continue;
    const row = axis === 'row' ? moved : at.row;
    const col = axis === 'col' ? moved : at.col;
    out[toAddress(row, col)] = value;
  }
  return out;
}

// After a sort: per-cell data follows its row. order[i] = the old row now at row block.top + i
export function reorderKeys(map, block, order) {
  const out = { ...(map || {}) };
  for (let r = block.top; r <= block.bottom; r++) {
    for (let c = block.left; c <= block.right; c++) delete out[toAddress(r, c)];
  }
  order.forEach((oldRow, i) => {
    for (let c = block.left; c <= block.right; c++) {
      const value = (map || {})[toAddress(oldRow, c)];
      if (value !== undefined) out[toAddress(block.top + i, c)] = value;
    }
  });
  return out;
}

/* ---------------- sorting ---------------- */

// Sort key: numbers first (by value), then text (without regard to capitals), empty cells last
function compareValues(a, b, ascending) {
  const empty = (v) => v === '' || v === null || v === undefined;
  if (empty(a) && empty(b)) return 0;
  if (empty(a)) return 1; // empty cells stay at the bottom in both directions
  if (empty(b)) return -1;

  const rank = (v) => (typeof v === 'number' ? 0 : typeof v === 'boolean' ? 2 : 1);
  let result;
  if (rank(a) !== rank(b)) result = rank(a) - rank(b);
  else if (typeof a === 'number') result = a - b;
  else result = String(a).toLowerCase().localeCompare(String(b).toLowerCase());
  return ascending ? result : -result;
}

// Sorts whole rows of a block of the sheet by one column of that block.
// block: { top, bottom, left, right } (0-based, inclusive). keyCol: the column to sort by.
// Whole rows of the block move together, so related data stays related. Formulas move with
// their row and their relative references follow (like copy and paste); formatting is
// handled by the caller with the same `order` list that is returned.
export function sortBlock(sheet, block, keyCol, ascending = true) {
  const { top, bottom, left, right } = block;
  if (keyCol < left || keyCol > right) throw new Error('The sort column is outside the selected cells.');

  const calc = createCalculator(sheet);
  const rows = [];
  for (let r = top; r <= bottom; r++) rows.push({ row: r, key: calc.value(toAddress(r, keyCol)) });

  const sorted = rows
    .map((item, position) => ({ ...item, position }))
    .sort((x, y) => compareValues(x.key, y.key, ascending) || x.position - y.position); // stable

  const cells = { ...sheet.cells };
  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) delete cells[toAddress(r, c)];
  }

  sorted.forEach((item, index) => {
    const target = top + index;
    for (let c = left; c <= right; c++) {
      const raw = sheet.cells[toAddress(item.row, c)];
      if (raw === undefined || raw === '') continue;
      cells[toAddress(target, c)] = shiftFormula(raw, target - item.row, 0);
    }
  });

  // order[i] = the old row that is now at row top + i
  return { ...sheet, cells, order: sorted.map((item) => item.row) };
}

/* ---------------- filtering ---------------- */

// The different values of a column (as shown), for the filter list
export function filterValues(sheet, col, fromRow, toRow) {
  const calc = createCalculator(sheet);
  const seen = new Map();
  for (let r = fromRow; r <= toRow; r++) {
    const shown = calc.display(toAddress(r, col));
    seen.set(shown, (seen.get(shown) || 0) + 1);
  }
  return [...seen.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => compareValues(Number.isNaN(Number(a.value)) || a.value === '' ? a.value : Number(a.value),
      Number.isNaN(Number(b.value)) || b.value === '' ? b.value : Number(b.value), true));
}

// The rows to hide so that only rows whose value in `col` is in `allowed` are shown.
// Nothing is deleted or moved: a filter only hides rows.
export function rowsHiddenByFilter(sheet, col, fromRow, toRow, allowed) {
  const calc = createCalculator(sheet);
  const hidden = [];
  for (let r = fromRow; r <= toRow; r++) {
    if (!allowed.has(calc.display(toAddress(r, col)))) hidden.push(r);
  }
  return hidden;
}

/* ---------------- CSV ---------------- */

// Text of a cell for a CSV file. A text that a spreadsheet program could take for a
// formula (starts with = + - @) gets a ' in front, so opening the file elsewhere can never run it.
function csvField(text, delimiter, isNumber, keepFormulas = false) {
  let value = text;
  if (!isNumber && !keepFormulas && /^[=+\-@]/.test(value)) value = "'" + value;
  if (value.includes('"') || value.includes('\n') || value.includes('\r') || value.includes(delimiter)) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return value;
}

// mode: "values" (what you see) or "formulas" (what is typed in the cells, formulas included
// so they work when the file is opened in a spreadsheet program)
export function toCsv(sheet, { mode = 'values', delimiter = ',' } = {}) {
  let lastRow = -1;
  let lastCol = -1;
  for (const [addr, raw] of Object.entries(sheet.cells)) {
    const at = parseAddress(addr);
    if (!at || raw === '' || raw === undefined) continue;
    lastRow = Math.max(lastRow, at.row);
    lastCol = Math.max(lastCol, at.col);
  }

  const calc = createCalculator(sheet);
  const lines = [];
  for (let r = 0; r <= lastRow; r++) {
    const fields = [];
    for (let c = 0; c <= lastCol; c++) {
      const addr = toAddress(r, c);
      if (mode === 'formulas') {
        const raw = sheet.cells[addr];
        fields.push(csvField(raw === undefined ? '' : String(raw), delimiter, false, true));
      } else {
        const value = calc.value(addr);
        fields.push(csvField(calc.display(addr), delimiter, typeof value === 'number'));
      }
    }
    lines.push(fields.join(delimiter));
  }
  return lines.join('\r\n');
}

// Reads CSV text into rows of text. Handles quotes, commas, semicolons or tabs, and CR LF / LF.
export function parseCsv(text) {
  const source = String(text).replace(/^\uFEFF/, '');

  // the separator is the one used most in the first line (outside quotes)
  const firstLine = (() => {
    let inQuotes = false;
    for (let i = 0; i < source.length; i++) {
      if (source[i] === '"') inQuotes = !inQuotes;
      else if (!inQuotes && (source[i] === '\n' || source[i] === '\r')) return source.slice(0, i);
    }
    return source;
  })();
  const count = (ch) => (firstLine.match(new RegExp(ch === '\t' ? '\\t' : '\\' + ch, 'g')) || []).length;
  const delimiter = [',', ';', '\t'].map((d) => ({ d, n: count(d) })).sort((a, b) => b.n - a.n)[0];
  const sep = delimiter.n > 0 ? delimiter.d : ',';

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  while (i < source.length) {
    const ch = source[i];
    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuotes = false; i++; continue;
      }
      field += ch; i++; continue;
    }
    if (ch === '"' && field === '') { inQuotes = true; i++; continue; }
    if (ch === sep) { row.push(field); field = ''; i++; continue; }
    if (ch === '\r' || ch === '\n') {
      row.push(field); rows.push(row); row = []; field = '';
      if (ch === '\r' && source[i + 1] === '\n') i++;
      i++; continue;
    }
    field += ch; i++;
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }

  // a file that ends with a line break has no extra empty row
  return rows;
}

// CSV text -> { rows, cols, cells } (cells hold the text of the file; numbers stay numbers because
// the engine reads "12.5" as a number). Fails clearly if the file does not fit in a sheet.
export function csvToSheet(text, limits = { rows: 200, cols: 52 }) {
  const table = parseCsv(text);
  const cols = table.reduce((m, r) => Math.max(m, r.length), 0);
  if (table.length === 0 || cols === 0) throw new Error('This file is empty.');
  if (table.length > limits.rows || cols > limits.cols) {
    throw new Error(
      `This file has ${table.length} rows and ${cols} columns. A sheet can hold up to ${limits.rows} rows and ${limits.cols} columns.`
    );
  }

  const cells = {};
  table.forEach((fields, r) => {
    fields.forEach((value, c) => {
      if (value === '') return;
      cells[toAddress(r, c)] = value;
    });
  });

  return { rows: Math.max(table.length, 1), cols: Math.max(cols, 1), cells };
}
