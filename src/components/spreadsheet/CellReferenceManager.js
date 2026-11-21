// CellReferenceManager.js
// Runtime registry for every embedded spreadsheet + the formula evaluator +
// the rule that resolves a "#C1" reference to the right spreadsheet.
//
// The saved source of truth is the Quill Delta (the spreadsheet blot's value).
// This manager mirrors it at runtime so the grid, the #refs and the editor stay in sync.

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
    rowHeights: {} // { rowIndex: px }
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
  return out;
}

/* ---------------- formulas (no eval) ---------------- */

class FormulaError extends Error {}
const ERRS = new Set(['#CYCLE!', '#DIV/0!', '#VALUE!', '#ERR!', '#REF!', '#NAME?']);
const isErr = (v) => typeof v === 'string' && ERRS.has(v);
const ERR = () => new FormulaError('#ERR!');

function tokenize(src) {
  const toks = [];
  const re = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z]{1,3}[0-9]{1,4})(?::([A-Za-z]{1,3}[0-9]{1,4}))?(?![A-Za-z0-9(])|([A-Za-z]+)(?=\s*\()|([-+*/^(),]))\s*/y;
  let last = 0;
  while (last < src.length) {
    re.lastIndex = last;
    const m = re.exec(src);
    if (!m) throw ERR();
    last = re.lastIndex;
    if (m[1] !== undefined) toks.push({ t: 'num', v: parseFloat(m[1]) });
    else if (m[2]) toks.push(m[3] ? { t: 'range', a: m[2], b: m[3] } : { t: 'ref', v: m[2] });
    else if (m[4]) toks.push({ t: 'fn', v: m[4].toUpperCase() });
    else toks.push({ t: 'op', v: m[5] });
  }
  return toks;
}

// Value of one cell: '' | number | string. Formulas are evaluated.
function cellValue(sheet, addr, stack) {
  const key = addr.toUpperCase();
  const raw = sheet.cells[key];
  if (raw === undefined || raw === null || raw === '') return '';
  // A formula is anything that starts with "=" (leading spaces are allowed: " =A1+B1")
  if (typeof raw === 'string' && raw.trimStart()[0] === '=') {
    if (stack.includes(key)) return '#CYCLE!';
    return evalFormula(raw.trimStart().slice(1), sheet, [...stack, key]);
  }
  return String(raw);
}

function evalFormula(src, sheet, stack) {
  try {
    const toks = tokenize(src);
    let p = 0;
    const isOp = (v) => toks[p] && toks[p].t === 'op' && toks[p].v === v;
    const num = (v) => {
      if (Array.isArray(v)) throw new FormulaError('#VALUE!');
      return v;
    };

    const scalar = (addr) => {
      const v = cellValue(sheet, addr, stack);
      if (typeof v === 'number') return v;
      if (v === '') return 0;
      if (isErr(v)) throw new FormulaError(v);
      const n = Number(v);
      if (Number.isNaN(n)) throw new FormulaError('#VALUE!');
      return n;
    };

    const rangeValues = (a, b) => {
      const A = parseAddress(a);
      const B = parseAddress(b);
      if (!A || !B) throw new FormulaError('#REF!');
      const out = [];
      for (let r = Math.min(A.row, B.row); r <= Math.max(A.row, B.row); r++) {
        for (let c = Math.min(A.col, B.col); c <= Math.max(A.col, B.col); c++) {
          if (r >= sheet.rows || c >= sheet.cols) continue;
          const v = cellValue(sheet, toAddress(r, c), stack);
          if (isErr(v)) throw new FormulaError(v);
          if (typeof v === 'number') out.push(v);
          else if (v !== '' && !Number.isNaN(Number(v))) out.push(Number(v));
        }
      }
      return out;
    };

    const callFn = (name, args) => {
      const flat = args.flat();
      switch (name) {
        case 'SUM': return flat.reduce((a, b) => a + b, 0);
        case 'AVERAGE':
          if (!flat.length) throw new FormulaError('#DIV/0!');
          return flat.reduce((a, b) => a + b, 0) / flat.length;
        case 'MIN': return flat.length ? Math.min(...flat) : 0;
        case 'MAX': return flat.length ? Math.max(...flat) : 0;
        case 'COUNT': return flat.length;
        case 'ABS': return Math.abs(num(args[0]));
        case 'ROUND': {
          const d = args.length > 1 ? num(args[1]) : 0;
          const f = Math.pow(10, d);
          return Math.round(num(args[0]) * f) / f;
        }
        default: throw new FormulaError('#NAME?');
      }
    };

    const expr = () => {
      let v = term();
      while (isOp('+') || isOp('-')) {
        const o = toks[p++].v;
        const r = term();
        v = o === '+' ? num(v) + num(r) : num(v) - num(r);
      }
      return v;
    };
    const term = () => {
      let v = power();
      while (isOp('*') || isOp('/')) {
        const o = toks[p++].v;
        const r = power();
        if (o === '*') v = num(v) * num(r);
        else {
          if (num(r) === 0) throw new FormulaError('#DIV/0!');
          v = num(v) / num(r);
        }
      }
      return v;
    };
    const power = () => {
      const b = unary();
      if (isOp('^')) {
        p++;
        return Math.pow(num(b), num(power()));
      }
      return b;
    };
    const unary = () => {
      if (isOp('-')) { p++; return -num(unary()); }
      if (isOp('+')) { p++; return num(unary()); }
      return primary();
    };
    const primary = () => {
      const t = toks[p++];
      if (!t) throw ERR();
      if (t.t === 'num') return t.v;
      if (t.t === 'ref') return scalar(t.v);
      if (t.t === 'range') return rangeValues(t.a, t.b);
      if (t.t === 'fn') {
        if (!isOp('(')) throw ERR();
        p++;
        const args = [];
        if (!isOp(')')) {
          for (;;) {
            args.push(expr());
            if (isOp(',')) { p++; continue; }
            break;
          }
        }
        if (!isOp(')')) throw ERR();
        p++;
        return callFn(t.v, args);
      }
      if (t.t === 'op' && t.v === '(') {
        const v = expr();
        if (!isOp(')')) throw ERR();
        p++;
        return v;
      }
      throw ERR();
    };

    const result = expr();
    if (p < toks.length) throw ERR();
    if (Array.isArray(result)) return '#VALUE!';
    if (typeof result === 'number' && !Number.isFinite(result)) return '#ERR!';
    return result;
  } catch (e) {
    if (e instanceof FormulaError) return e.message;
    return '#ERR!';
  }
}

// Text shown in a cell / in a #reference
export function displayValue(sheet, addr) {
  const v = cellValue(sheet, addr, []);
  if (typeof v === 'number') return String(+v.toPrecision(12));
  return String(v);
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

  setColWidth(id, col, px) {
    const s = this.sheets.get(id);
    if (s) { s.colWidths[col] = clamp(Math.round(px), 40, 600); this.changed(); }
  }

  setRowHeight(id, row, px) {
    const s = this.sheets.get(id);
    if (s) { s.rowHeights[row] = clamp(Math.round(px), 20, 300); this.changed(); }
  }

  rename(id, name) {
    const s = this.sheets.get(id);
    if (s) { s.name = String(name).trim().slice(0, 40) || s.name; this.changed(); }
  }

  changed() {
    this.version++;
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
