// CellReferenceManager.js
// Runtime registry for every embedded spreadsheet + the formula evaluator +
// the rule that resolves a "#C1" reference to the right spreadsheet.
//
// The saved source of truth is the Quill Delta (the spreadsheet blot's value).
// This manager mirrors it at runtime so the grid, the #refs and the editor stay in sync.

import { createCalculator } from './formulaEngine.js';
import {
  insertLines as insertLinesOp,
  deleteLines as deleteLinesOp,
  sortBlock as sortBlockOp,
  changeLineSizes,
  moveKeys,
  reorderKeys,
  rowsHiddenByFilter
} from './sheetOps.js';
import { formatDisplay, mergeFormat, isPlain, MAX_FORMAT_CELLS } from './cellFormat.js';
import { cleanSize } from './sheetSize.js';

export const SHEET_ATTRIBUTE = 'data-wo-sheet';
const MAX_CELL_TEXT = 5000; // longest text in one cell
export const MAX_ROWS = 200;
export const MAX_COLS = 52;
export const DEFAULT_COL_WIDTH = 96;
export const DEFAULT_ROW_HEIGHT = 26;

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/* ---------------- addressing ---------------- */

// 0 -> A, 25 -> Z, 26 -> AA, 27 -> AB ...
export function colToName(index) {
  let n = index + 1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function nameToCol(name) {
  let n = 0;
  for (const ch of String(name).toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export function parseAddress(address) {
  const m = /^([A-Za-z]{1,3})([0-9]{1,4})$/.exec(String(address || '').trim());
  if (!m) return null;
  const row = parseInt(m[2], 10) - 1;
  if (row < 0) return null;
  return { col: nameToCol(m[1]), row };
}

export const toAddress = (row, col) => colToName(col) + (row + 1);

/* ---------------- sheet data ---------------- */

function newId() {
  return 'sheet_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function createSheet(rows, cols, name = '') {
  return {
    id: newId(),
    name,
    rows: clamp(parseInt(rows, 10) || 1, 1, MAX_ROWS),
    cols: clamp(parseInt(cols, 10) || 1, 1, MAX_COLS),
    cells: {}, // { "C1": "19", "D1": "=C1*2" }  (raw input)
    colWidths: {}, // { colIndex: px }
    rowHeights: {}, // { rowIndex: px }
    width: 0, // size of the whole spreadsheet in the page (0 = automatic)
    height: 0,
    formats: {}, // { "B2": { b: true, numFmt: "currency" } }, see cellFormat.js
    filter: null, // { col, top, bottom, allowed: [text], hidden: [row] } while rows are filtered
    width: null, // size and place in the document page, set by dragging; null = automatic
    height: null,
    offsetX: null,
    offsetY: null
  };
}

function normalize(s) {
  const out = { ...s };
  out.id = out.id || newId();
  out.name = out.name || 'Sheet';
  out.rows = clamp(parseInt(out.rows, 10) || 1, 1, MAX_ROWS);
  out.cols = clamp(parseInt(out.cols, 10) || 1, 1, MAX_COLS);
  out.cells = out.cells && typeof out.cells === 'object' ? out.cells : {};
  out.colWidths = out.colWidths || {};
  out.rowHeights = out.rowHeights || {};
  out.width = clamp(parseInt(out.width, 10) || 0, 0, 2000);
  out.height = clamp(parseInt(out.height, 10) || 0, 0, 2000);

  // A sheet can come from a saved document, which anyone could have edited by hand. Keep only
  // what makes sense: real addresses inside the sheet, text or numbers in cells, valid formats.
  const cells = {};
  for (const [addr, raw] of Object.entries(out.cells)) {
    const at = parseAddress(addr);
    if (!at || at.row >= out.rows || at.col >= out.cols) continue;
    if (typeof raw === 'number' && Number.isFinite(raw)) cells[addr] = String(raw);
    else if (typeof raw === 'string') cells[addr] = raw.slice(0, MAX_CELL_TEXT);
  }
  out.cells = cells;

  const formats = {};
  const given = out.formats && typeof out.formats === 'object' ? out.formats : {};
  for (const [addr, fmt] of Object.entries(given)) {
    const at = parseAddress(addr);
    if (!at || at.row >= out.rows || at.col >= out.cols || !fmt || typeof fmt !== 'object') continue;
    const clean = mergeFormat(null, fmt);
    if (clean) formats[addr] = clean;
  }
  out.formats = formats;

  // size and place in the page (sheetSize.js): only sensible numbers are kept
  Object.assign(out, cleanSize(out));

  // the filter: kept only if it is complete and inside the sheet
  const f = out.filter;
  out.filter = null;
  const isRow = (n) => Number.isInteger(n) && n >= 0 && n < out.rows;
  if (f && typeof f === 'object' && Number.isInteger(f.col) && f.col >= 0 && f.col < out.cols &&
      isRow(f.top) && isRow(f.bottom) && f.top <= f.bottom && Array.isArray(f.allowed) && Array.isArray(f.hidden)) {
    out.filter = {
      col: f.col,
      top: f.top,
      bottom: f.bottom,
      allowed: f.allowed.filter((v) => typeof v === 'string').slice(0, 500).map((v) => v.slice(0, 200)),
      hidden: [...new Set(f.hidden.filter((r) => isRow(r) && r >= f.top && r <= f.bottom))]
    };
  }
  return out;
}

/* ---------------- formulas ---------------- */
// The formulas themselves are worked out by formulaEngine.js (no eval). Here we only keep
// one calculator per sheet. It remembers every cell it has worked out, so a cell that
// is shown several times (grid, #references) is calculated once. The memory is dropped
// whenever any cell changes, so every formula that depends on the change is
// recalculated the next time it is shown.

let formulaVersion = 0;
const calculators = new WeakMap(); // sheet -> { version, calc }

function calculatorFor(sheet) {
  const entry = calculators.get(sheet);
  if (entry && entry.version === formulaVersion) return entry.calc;
  const calc = createCalculator(sheet);
  calculators.set(sheet, { version: formulaVersion, calc });
  return calc;
}

// Text shown in a cell / in a #reference
export function displayValue(sheet, addr) {
  const calc = calculatorFor(sheet);
  const shown = calc.display(addr);
  const fmt = sheet.formats && sheet.formats[String(addr).toUpperCase()];
  return fmt && fmt.numFmt ? formatDisplay(calc.value(addr), shown, fmt) : shown;
}

/* ---------------- manager ---------------- */

class CellReferenceManager {
  sheets = new Map(); // id -> sheet (live)
  owners = new Map(); // id -> DOM node of the blot that owns it
  listeners = new Set();
  version = 0;
  quill = null;
  timer = null;

  subscribe = (fn) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getVersion = () => this.version;

  attach(quill) {
    this.quill = quill;
  }

  // Called by the spreadsheet blot when it is created (new, loaded, pasted or undone).
  // If another LIVE blot already owns this id (copy/paste), the sheet gets a new id so a
  // reference can never silently read from the wrong spreadsheet.
  claim(value, node) {
    const s = normalize(JSON.parse(JSON.stringify(value || {})));
    const prev = this.owners.get(s.id);
    if (prev && prev !== node && prev.isConnected) {
      s.id = newId();
      s.name = s.name + ' (copy)';
    }
    this.sheets.set(s.id, s);
    this.owners.set(s.id, node);
    return s;
  }

  // Deep copy, used as the value saved into the Delta (so history snapshots are immutable)
  snapshot(id) {
    const s = this.sheets.get(id);
    return s ? JSON.parse(JSON.stringify(s)) : null;
  }

  listSheets(root) {
    if (!root) return [];
    return Array.from(root.querySelectorAll('.wo-sheet'))
      .map((n) => this.sheets.get(n.dataset.sheetId))
      .filter(Boolean)
      .map((s) => ({ id: s.id, name: s.name }));
  }

  nextSheetName(root) {
    let max = 0;
    this.listSheets(root).forEach((s) => {
      const m = /^Sheet (\d+)$/.exec(s.name);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return `Sheet ${max + 1}`;
  }

  /* ---- mutations (each one notifies the grid, the #refs, and the autosave) ---- */

  setCell(id, addr, raw) {
    this.setCells(id, [[addr, raw]]);
  }

  setCells(id, entries) {
    const s = this.sheets.get(id);
    if (!s) return;
    entries.forEach(([addr, raw]) => {
      const key = String(addr).toUpperCase();
      if (raw === '' || raw === null || raw === undefined) delete s.cells[key];
      else s.cells[key] = String(raw);
    });
    this.changed();
  }

  // size of the whole spreadsheet inside the page (set by the resize handles in the document)
  setBox(id, width, height) {
    const s = this.sheets.get(id);
    if (!s) return;
    s.width = clamp(Math.round(width) || 0, 0, 2000);
    s.height = clamp(Math.round(height) || 0, 0, 2000);
    this.changed();
  }

  setColWidth(id, col, px) {
    const s = this.sheets.get(id);
    if (s) { s.colWidths[col] = clamp(Math.round(px), 40, 600); this.changed(); }
  }

  setRowHeight(id, row, px) {
    const s = this.sheets.get(id);
    if (s) { s.rowHeights[row] = clamp(Math.round(px), 20, 300); this.changed(); }
  }

  // Inserts `count` rows or columns (axis "row" | "col") before `index`. Formulas, row heights
  // and column widths move with the cells. Throws an Error with a readable message if the
  // sheet would become too large. Answers with how many were really inserted.
  insertLines(id, axis, index, count = 1) {
    const s = this.sheets.get(id);
    if (!s) return 0;
    const next = insertLinesOp(s, axis, index, count, { rows: MAX_ROWS, cols: MAX_COLS });
    return this.#applyLines(s, next, axis, index);
  }

  // Deletes `count` rows or columns starting at `index`. Formulas that used a deleted cell show #REF!.
  // Answers with how many were really deleted (a negative number).
  deleteLines(id, axis, index, count = 1) {
    const s = this.sheets.get(id);
    if (!s) return 0;
    const next = deleteLinesOp(s, axis, index, count);
    return this.#applyLines(s, next, axis, index);
  }

  #applyLines(sheet, next, axis, index) {
    const key = axis === 'row' ? 'rows' : 'cols';
    const delta = next[key] - sheet[key];
    const sizes = axis === 'row' ? 'rowHeights' : 'colWidths';

    sheet[key] = next[key];
    sheet.cells = next.cells;
    sheet.formats = moveKeys(sheet.formats, axis, index, delta);
    sheet.filter = null; // rows moved: the old filter no longer fits
    sheet[sizes] = changeLineSizes(sheet[sizes], index, delta);
    this.changed();
    return delta;
  }

  // Whether any cell in rows / columns index .. index+count-1 has something in it
  linesHaveData(id, axis, index, count = 1) {
    const s = this.sheets.get(id);
    if (!s) return false;
    return Object.entries(s.cells).some(([addr, raw]) => {
      const at = parseAddress(addr);
      return at && raw !== '' && at[axis] >= index && at[axis] < index + count;
    });
  }

  // The last row and column that have something in them (-1 when the sheet is empty)
  usedExtent(id) {
    const s = this.sheets.get(id);
    let row = -1;
    let col = -1;
    if (s) {
      for (const [addr, raw] of Object.entries(s.cells)) {
        const at = parseAddress(addr);
        if (!at || raw === '') continue;
        row = Math.max(row, at.row);
        col = Math.max(col, at.col);
      }
    }
    return { row, col };
  }

  // Sorts whole rows of block { top, bottom, left, right } by column keyCol.
  sortBlock(id, block, keyCol, ascending = true) {
    const s = this.sheets.get(id);
    if (!s) return;
    const result = sortBlockOp(s, block, keyCol, ascending);

    const heights = { ...s.rowHeights };
    result.order.forEach((oldRow, i) => {
      const target = block.top + i;
      if (s.rowHeights[oldRow] !== undefined) heights[target] = s.rowHeights[oldRow];
      else delete heights[target];
    });

    s.cells = result.cells;
    s.formats = reorderKeys(s.formats, block, result.order);
    s.filter = null;
    s.rowHeights = heights;
    this.changed();
  }

  // Sets the size and place of the sheet in the document page: { width, height, offsetX, offsetY }.
  // null means automatic. Only numbers that make sense are kept (see cleanSize).
  setSize(id, size) {
    const s = this.sheets.get(id);
    if (!s) return;
    Object.assign(s, cleanSize(size));
    this.changed();
  }

  // Hides the rows top..bottom whose value in column `col` is not in `allowed` (an array of the
  // texts shown in the cells). Nothing is deleted. The hidden rows are worked out now and kept
  // until the filter is changed or cleared, so editing a cell never makes its row vanish.
  setFilter(id, { col, top, bottom, allowed }) {
    const s = this.sheets.get(id);
    if (!s) return;
    if (!(col >= 0 && col < s.cols && top >= 0 && bottom < s.rows && top <= bottom)) {
      throw new Error('The filter range is outside the sheet.');
    }
    const hidden = rowsHiddenByFilter(s, col, top, bottom, new Set(allowed));
    s.filter = { col, top, bottom, allowed: [...allowed], hidden };
    this.changed();
  }

  clearFilter(id) {
    const s = this.sheets.get(id);
    if (s && s.filter) {
      s.filter = null;
      this.changed();
    }
  }

  hiddenRows(id) {
    const s = this.sheets.get(id);
    return new Set(s && s.filter ? s.filter.hidden : []);
  }

  // Replaces everything in the sheet with imported data (rows and columns never shrink).
  replaceContents(id, { rows, cols, cells }) {
    const s = this.sheets.get(id);
    if (!s) return;
    s.rows = clamp(Math.max(s.rows, rows), 1, MAX_ROWS);
    s.cols = clamp(Math.max(s.cols, cols), 1, MAX_COLS);
    s.cells = cells;
    s.formats = {};
    s.filter = null;
    s.rowHeights = {};
    s.colWidths = {};
    this.changed();
  }

  // Changes how cells in range { r1, r2, c1, c2 } look. `changes` is an object such as
  // { b: true, color: "#ff0000", numFmt: "percent" }; null / false removes a property.
  formatRange(id, range, changes) {
    const s = this.sheets.get(id);
    if (!s) return;
    const count = (range.r2 - range.r1 + 1) * (range.c2 - range.c1 + 1);
    if (count > MAX_FORMAT_CELLS) {
      throw new Error(`Select fewer cells to format (up to ${MAX_FORMAT_CELLS.toLocaleString('en-US')} at a time).`);
    }

    const formats = { ...s.formats };
    for (let r = range.r1; r <= range.r2; r++) {
      for (let c = range.c1; c <= range.c2; c++) {
        const addr = toAddress(r, c);
        const next = mergeFormat(formats[addr], changes);
        if (next) formats[addr] = next;
        else delete formats[addr];
      }
    }
    s.formats = formats;
    this.changed();
  }

  clearFormats(id, range) {
    const s = this.sheets.get(id);
    if (!s) return;
    const formats = { ...s.formats };
    for (let r = range.r1; r <= range.r2; r++) {
      for (let c = range.c1; c <= range.c2; c++) delete formats[toAddress(r, c)];
    }
    s.formats = formats;
    this.changed();
  }

  getFormat(id, addr) {
    const s = this.sheets.get(id);
    const fmt = s && s.formats[String(addr).toUpperCase()];
    return isPlain(fmt) ? null : fmt;
  }

  // The data of every sheet in the editor is written into its element before the document is
  // saved. This is what lets a spreadsheet (cells, formulas, formats) come back when the
  // document is opened again: the saved HTML carries it as data-wo-sheet.
  syncDom(root) {
    if (!root) return;
    for (const node of root.querySelectorAll('.wo-sheet')) {
      const sheet = this.sheets.get(node.dataset.sheetId);
      if (sheet) node.setAttribute(SHEET_ATTRIBUTE, JSON.stringify(sheet));
    }
  }

  // Reads the sheet back from an element of a saved document. null if there is none or it is not valid.
  readDom(node) {
    const text = node && node.getAttribute && node.getAttribute(SHEET_ATTRIBUTE);
    if (!text) return null;
    try {
      const value = JSON.parse(text);
      return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch {
      return null;
    }
  }

  rename(id, name) {
    const s = this.sheets.get(id);
    if (s) { s.name = String(name).trim().slice(0, 40) || s.name; this.changed(); }
  }

  changed() {
    this.version++;
    formulaVersion++; // forget every calculated value; formulas are recalculated when shown
    this.listeners.forEach((fn) => fn());
    this.docChanged();
  }

  // Cell edits do not produce a Delta change on their own, so tell the editor
  // (and therefore the autosave) that the document content changed.
  docChanged() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      const q = this.quill;
      if (!q) return;
      try {
        const Delta = q.constructor.import('delta');
        q.emitter.emit('text-change', new Delta(), q.getContents(), 'user');
      } catch {
        // editor already destroyed
      }
    }, 400);
  }

  /* ---- reference resolution ----
   * Rule: a "#C1" with no pin reads from the NEAREST PRECEDING spreadsheet in the
   * document. With no spreadsheet before it, it shows #NO_SHEET (never guesses).
   * A reference can be pinned to one specific sheet (right-click the reference).
   */
  resolveRef(chip) {
    const ref = chip.dataset.ref || '';
    const addr = parseAddress(ref);
    if (!addr) return { state: 'error', text: '#REF!', title: `"${ref}" is not a valid cell reference` };

    const root = chip.closest('.ql-editor');
    if (!root) return { state: 'pending', text: '#' + ref, title: '' };

    let sheet = null;
    const pinned = chip.dataset.sheetId;
    if (pinned) {
      sheet = this.sheets.get(pinned);
      const owner = this.owners.get(pinned);
      if (!sheet || !owner || !owner.isConnected) {
        return { state: 'error', text: '#SHEET?', title: 'The pinned spreadsheet no longer exists' };
      }
    } else {
      for (const n of root.querySelectorAll('.wo-sheet')) {
        if (n.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING) {
          sheet = this.sheets.get(n.dataset.sheetId) || sheet;
        } else break;
      }
      if (!sheet) {
        return { state: 'error', text: '#NO_SHEET', title: 'No spreadsheet appears before this reference' };
      }
    }

    if (addr.row >= sheet.rows || addr.col >= sheet.cols) {
      return { state: 'error', text: '#REF!', title: `${ref} is outside ${sheet.name}` };
    }
    const text = displayValue(sheet, toAddress(addr.row, addr.col));
    return { state: text === '' ? 'empty' : 'ok', text, title: `${sheet.name}!${ref}` };
  }
}

const manager = new CellReferenceManager();
export default manager;
