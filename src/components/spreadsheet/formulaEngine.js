// formulaEngine.js
// The WordOra spreadsheet formula engine. Plain JavaScript with no browser or
// React code, so it can be tested directly with `npm run test:formulas`.
//
// It NEVER uses eval() or Function(). A formula is turned into tokens, then into
// a small syntax tree, and the tree is evaluated.
//
// Supported:
//   operators   + - * / ^ & = <> < > <= >= %  and parentheses
//   references  A1, $A$1, $A1, A$1 and ranges such as A1:B10
//   values      numbers, "text" (use "" for a quote inside text), TRUE, FALSE
//   functions   see FUNCTIONS at the bottom of this file

export const ERRORS = ['#CYCLE!', '#DIV/0!', '#VALUE!', '#ERR!', '#REF!', '#NAME?', '#NUM!'];
const ERROR_SET = new Set(ERRORS);
export const isErrorValue = (v) => typeof v === 'string' && ERROR_SET.has(v);

export class FormulaError extends Error {}
const fail = (code) => new FormulaError(code);

/* ---------------- addresses ---------------- */

export function nameToCol(name) {
  let n = 0;
  for (const ch of name.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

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

// "$B$3" -> { col: 1, row: 2 }.  Returns null for anything that is not a cell address.
function parseCell(text) {
  const m = /^\$?([A-Za-z]{1,3})\$?([0-9]{1,4})$/.exec(text);
  if (!m) return null;
  const row = parseInt(m[2], 10) - 1;
  if (row < 0) return null;
  return { col: nameToCol(m[1]), row };
}

/* ---------------- tokenizer ---------------- */

const CELL = '\\$?[A-Za-z]{1,3}\\$?[0-9]{1,4}';
const TOKEN = new RegExp(
  '\\s*(?:' +
    '(\\d+(?:\\.\\d+)?(?:[eE][-+]?\\d+)?|\\.\\d+)' + // 1 number
    '|"((?:[^"]|"")*)"' + // 2 text in quotes
    `|(${CELL})(?::(${CELL}))?(?![A-Za-z0-9_(])` + // 3, 4 cell or range
    '|([A-Za-z_][A-Za-z0-9_.]*)' + // 5 function name or TRUE / FALSE
    '|(<>|<=|>=|[-+*/^&=<>(),%])' + // 6 operator
    ')\\s*',
  'y'
);

export function tokenize(src) {
  const tokens = [];
  let last = 0;
  while (last < src.length) {
    // "#REF!" is what a formula contains after a cell it used was deleted
    const rest = src.slice(last);
    const lead = rest.length - rest.trimStart().length;
    if (rest.startsWith('#REF!', lead)) {
      tokens.push({ t: 'err', v: '#REF!' });
      last += lead + 5;
      continue;
    }

    TOKEN.lastIndex = last;
    const m = TOKEN.exec(src);
    if (!m || TOKEN.lastIndex === last) throw fail('#ERR!');
    last = TOKEN.lastIndex;

    if (m[1] !== undefined) tokens.push({ t: 'num', v: parseFloat(m[1]) });
    else if (m[2] !== undefined) tokens.push({ t: 'str', v: m[2].replace(/""/g, '"') });
    else if (m[3]) tokens.push(m[4] ? { t: 'range', a: m[3], b: m[4] } : { t: 'ref', v: m[3] });
    else if (m[5]) {
      const upper = m[5].toUpperCase();
      // a name directly followed by "(" is a function, TRUE / FALSE are values
      const next = src.slice(last).trimStart()[0];
      if (next === '(') tokens.push({ t: 'fn', v: upper });
      else if (upper === 'TRUE' || upper === 'FALSE') tokens.push({ t: 'bool', v: upper === 'TRUE' });
      else throw fail('#NAME?');
    } else tokens.push({ t: 'op', v: m[6] });
  }
  return tokens;
}

/* ---------------- parser (tokens -> syntax tree) ---------------- */

// Precedence, lowest to highest (same order as Excel):
//   comparison  <  &  <  + -  <  * /  <  ^  <  unary minus  <  %
export function parseFormula(src) {
  const toks = tokenize(src);
  let p = 0;

  const isOp = (v) => toks[p] && toks[p].t === 'op' && toks[p].v === v;
  const isAnyOp = (list) => toks[p] && toks[p].t === 'op' && list.includes(toks[p].v);

  const comparison = () => {
    let left = concat();
    while (isAnyOp(['=', '<>', '<', '>', '<=', '>='])) {
      const op = toks[p++].v;
      left = { type: 'bin', op, left, right: concat() };
    }
    return left;
  };
  const concat = () => {
    let left = additive();
    while (isOp('&')) {
      p++;
      left = { type: 'bin', op: '&', left, right: additive() };
    }
    return left;
  };
  const additive = () => {
    let left = term();
    while (isAnyOp(['+', '-'])) {
      const op = toks[p++].v;
      left = { type: 'bin', op, left, right: term() };
    }
    return left;
  };
  const term = () => {
    let left = power();
    while (isAnyOp(['*', '/'])) {
      const op = toks[p++].v;
      left = { type: 'bin', op, left, right: power() };
    }
    return left;
  };
  const power = () => {
    const base = unary();
    if (isOp('^')) {
      p++;
      return { type: 'bin', op: '^', left: base, right: power() };
    }
    return base;
  };
  const unary = () => {
    if (isOp('-')) { p++; return { type: 'neg', arg: unary() }; }
    if (isOp('+')) { p++; return unary(); }
    return postfix();
  };
  const postfix = () => {
    let node = primary();
    while (isOp('%')) {
      p++;
      node = { type: 'pct', arg: node };
    }
    return node;
  };
  const primary = () => {
    const t = toks[p++];
    if (!t) throw fail('#ERR!');
    if (t.t === 'num') return { type: 'num', v: t.v };
    if (t.t === 'str') return { type: 'str', v: t.v };
    if (t.t === 'bool') return { type: 'bool', v: t.v };
    if (t.t === 'err') throw fail(t.v);
    if (t.t === 'ref') {
      const a = parseCell(t.v);
      if (!a) throw fail('#REF!');
      return { type: 'ref', ...a };
    }
    if (t.t === 'range') {
      const a = parseCell(t.a);
      const b = parseCell(t.b);
      if (!a || !b) throw fail('#REF!');
      return {
        type: 'range',
        r1: Math.min(a.row, b.row), r2: Math.max(a.row, b.row),
        c1: Math.min(a.col, b.col), c2: Math.max(a.col, b.col)
      };
    }
    if (t.t === 'fn') {
      if (!isOp('(')) throw fail('#ERR!');
      p++;
      const args = [];
      if (!isOp(')')) {
        for (;;) {
          args.push(comparison());
          if (isOp(',')) { p++; continue; }
          break;
        }
      }
      if (!isOp(')')) throw fail('#ERR!');
      p++;
      return { type: 'call', name: t.v, args };
    }
    if (t.t === 'op' && t.v === '(') {
      const inner = comparison();
      if (!isOp(')')) throw fail('#ERR!');
      p++;
      return inner;
    }
    throw fail('#ERR!');
  };

  const tree = comparison();
  if (p < toks.length) throw fail('#ERR!');
  return tree;
}

/* ---------------- value helpers ---------------- */

const toNumber = (v) => {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v === '' || v === null || v === undefined) return 0;
  if (isErrorValue(v)) throw fail(v);
  const text = String(v).trim();
  const n = Number(text);
  if (text !== '' && !Number.isNaN(n)) return n;
  // a date written as text, such as 2026-12-31, counts as its serial number: =B2-TODAY()
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(text)) return toSerial(text);
  throw fail('#VALUE!');
};

const toText = (v) => {
  if (typeof v === 'number') return String(+v.toPrecision(15));
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (v === null || v === undefined) return '';
  if (isErrorValue(v)) throw fail(v);
  return String(v);
};

const toBool = (v) => {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (v === '') return false;
  if (isErrorValue(v)) throw fail(v);
  const up = String(v).toUpperCase();
  if (up === 'TRUE') return true;
  if (up === 'FALSE') return false;
  throw fail('#VALUE!');
};

// Rounds half away from zero like a spreadsheet does (Math.round(-2.5) would give -2)
function roundTo(x, digits, mode) {
  const d = Math.trunc(digits);
  const shift = (n, by) => {
    const [m, e = '0'] = String(n).split('e');
    return Number(`${m}e${Number(e) + by}`);
  };
  const scaled = shift(Math.abs(x), d);
  let r;
  if (mode === 'up') r = Math.ceil(scaled - 1e-12 * Math.max(1, scaled));
  else if (mode === 'down') r = Math.floor(scaled + 1e-12 * Math.max(1, scaled));
  else r = Math.round(scaled);
  return Math.sign(x) * shift(r, -d);
}

// Excel date serial numbers: 1 = 1900-01-01 (with Excel's day numbering, 1899-12-30 is day 0)
const DAY_MS = 86400000;
const EPOCH = Date.UTC(1899, 11, 30);
const serialFromParts = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - EPOCH) / DAY_MS);
const partsFromSerial = (serial) => {
  const dt = new Date(EPOCH + Math.floor(serial) * DAY_MS);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
};
const pad = (n, w = 2) => String(n).padStart(w, '0');
export const formatDateSerial = (serial) => {
  const { y, m, d } = partsFromSerial(serial);
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
};

// A date can be a serial number or text such as 2026-11-24
function toSerial(v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/.exec(v.trim());
    if (m) return serialFromParts(+m[1], +m[2], +m[3]);
  }
  return toNumber(v);
}

/* criteria such as ">5", "<=3", "<>done", "apple", "a*" (used by COUNTIF / SUMIF / AVERAGEIF) */
function makeCriteria(criteria) {
  if (typeof criteria === 'number' || typeof criteria === 'boolean') {
    const want = toNumber(criteria);
    return (v) => typeof v === 'number' && v === want;
  }
  const text = toText(criteria);
  const m = /^(<=|>=|<>|<|>|=)?(.*)$/s.exec(text);
  const op = m[1] || '=';
  const operand = m[2];
  const asNumber = operand.trim() !== '' && !Number.isNaN(Number(operand)) ? Number(operand) : null;

  const wildcard = (s) =>
    new RegExp('^' + s.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');

  return (v) => {
    if (asNumber !== null) {
      if (typeof v !== 'number') return op === '<>';
      if (op === '=') return v === asNumber;
      if (op === '<>') return v !== asNumber;
      if (op === '<') return v < asNumber;
      if (op === '>') return v > asNumber;
      if (op === '<=') return v <= asNumber;
      return v >= asNumber;
    }
    const cell = v === '' ? '' : toText(v);
    if (op === '=') return operand === '' ? cell === '' : wildcard(operand).test(cell);
    if (op === '<>') return operand === '' ? cell !== '' : !wildcard(operand).test(cell);
    if (v === '' || typeof v === 'number') return false;
    const a = cell.toLowerCase();
    const b = operand.toLowerCase();
    if (op === '<') return a < b;
    if (op === '>') return a > b;
    if (op === '<=') return a <= b;
    return a >= b;
  };
}

/* ---------------- evaluator ---------------- */

// A range seen by a function: its size, and a way to read any cell relative to it.
function makeRange(ev, r1, r2, c1, c2) {
  const rows = r2 - r1 + 1;
  const cols = c2 - c1 + 1;
  const values = [];
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      if (!ev.inBounds(r, c)) continue;
      values.push(ev.valueAt(r, c));
    }
  }
  return { isRange: true, r1, c1, rows, cols, values, at: (r, c) => ev.valueAt(r, c) };
}

const isRange = (x) => x && x.isRange === true;

// Numbers found in the arguments. In ranges only real numbers count (text, blanks
// and TRUE/FALSE are skipped). A number typed straight into the formula, such
// as SUM(1, "2", TRUE), is converted.
function collectNumbers(args) {
  const out = [];
  for (const arg of args) {
    if (isRange(arg)) {
      for (const v of arg.values) {
        if (isErrorValue(v)) throw fail(v);
        if (typeof v === 'number') out.push(v);
      }
    } else {
      out.push(toNumber(arg));
    }
  }
  return out;
}

function flatValues(args) {
  const out = [];
  for (const arg of args) {
    if (isRange(arg)) out.push(...arg.values);
    else out.push(arg);
  }
  return out;
}

const needArgs = (args, min, max = min) => {
  if (args.length < min || args.length > max) throw fail('#VALUE!');
};
const scalarArg = (v) => {
  if (isRange(v)) throw fail('#VALUE!');
  return v;
};

// The criteria of COUNTIF / SUMIF / AVERAGEIF is often a single cell, as in SUMIF(A:A, F4, B:B)
const criteriaArg = (v) => (isRange(v) && v.values.length === 1 ? v.values[0] : scalarArg(v));

// Functions get already-calculated arguments, except those in LAZY (IF, IFERROR),
// which get a function per argument so an unused branch is never calculated.
const FUNCTIONS = {
  /* math */
  SUM: (a) => collectNumbers(a).reduce((x, y) => x + y, 0),
  AVERAGE: (a) => {
    const n = collectNumbers(a);
    if (!n.length) throw fail('#DIV/0!');
    return n.reduce((x, y) => x + y, 0) / n.length;
  },
  MIN: (a) => { const n = collectNumbers(a); return n.length ? Math.min(...n) : 0; },
  MAX: (a) => { const n = collectNumbers(a); return n.length ? Math.max(...n) : 0; },
  COUNT: (a) => {
    let count = 0;
    for (const arg of a) {
      if (isRange(arg)) count += arg.values.filter((v) => typeof v === 'number').length;
      else {
        try { toNumber(arg); count++; } catch { /* text is not counted */ }
      }
    }
    return count;
  },
  COUNTA: (a) => flatValues(a).filter((v) => v !== '').length,
  ABS: (a) => { needArgs(a, 1); return Math.abs(toNumber(scalarArg(a[0]))); },
  ROUND: (a) => { needArgs(a, 1, 2); return roundTo(toNumber(scalarArg(a[0])), a[1] === undefined ? 0 : toNumber(a[1]), 'half'); },
  ROUNDUP: (a) => { needArgs(a, 1, 2); return roundTo(toNumber(scalarArg(a[0])), a[1] === undefined ? 0 : toNumber(a[1]), 'up'); },
  ROUNDDOWN: (a) => { needArgs(a, 1, 2); return roundTo(toNumber(scalarArg(a[0])), a[1] === undefined ? 0 : toNumber(a[1]), 'down'); },
  INT: (a) => { needArgs(a, 1); return Math.floor(toNumber(scalarArg(a[0]))); },
  MOD: (a) => {
    needArgs(a, 2);
    const n = toNumber(scalarArg(a[0]));
    const d = toNumber(scalarArg(a[1]));
    if (d === 0) throw fail('#DIV/0!');
    return n - d * Math.floor(n / d);
  },
  POWER: (a) => {
    needArgs(a, 2);
    const r = Math.pow(toNumber(scalarArg(a[0])), toNumber(scalarArg(a[1])));
    if (Number.isNaN(r)) throw fail('#NUM!');
    return r;
  },
  SQRT: (a) => {
    needArgs(a, 1);
    const n = toNumber(scalarArg(a[0]));
    if (n < 0) throw fail('#NUM!');
    return Math.sqrt(n);
  },

  /* logic */
  AND: (a) => {
    const vals = flatValues(a).filter((v) => v !== '' && !(typeof v === 'string' && !['TRUE', 'FALSE'].includes(v.toUpperCase())));
    if (!vals.length) throw fail('#VALUE!');
    return vals.every((v) => toBool(v));
  },
  OR: (a) => {
    const vals = flatValues(a).filter((v) => v !== '' && !(typeof v === 'string' && !['TRUE', 'FALSE'].includes(v.toUpperCase())));
    if (!vals.length) throw fail('#VALUE!');
    return vals.some((v) => toBool(v));
  },
  NOT: (a) => { needArgs(a, 1); return !toBool(scalarArg(a[0])); },

  /* conditional */
  COUNTIF: (a) => {
    needArgs(a, 2);
    if (!isRange(a[0])) throw fail('#VALUE!');
    const test = makeCriteria(criteriaArg(a[1]));
    return a[0].values.filter(test).length;
  },
  SUMIF: (a) => {
    needArgs(a, 2, 3);
    if (!isRange(a[0])) throw fail('#VALUE!');
    const test = makeCriteria(criteriaArg(a[1]));
    const source = a[2] === undefined ? a[0] : a[2];
    if (!isRange(source)) throw fail('#VALUE!');
    let total = 0;
    for (let r = 0; r < a[0].rows; r++) {
      for (let c = 0; c < a[0].cols; c++) {
        // the sum cells sit at the same offset as the criteria cells
        const crit = a[0].at(a[0].r1 + r, a[0].c1 + c);
        if (!test(crit)) continue;
        const v = source.at(source.r1 + r, source.c1 + c);
        if (isErrorValue(v)) throw fail(v);
        if (typeof v === 'number') total += v;
      }
    }
    return total;
  },
  AVERAGEIF: (a) => {
    needArgs(a, 2, 3);
    if (!isRange(a[0])) throw fail('#VALUE!');
    const test = makeCriteria(criteriaArg(a[1]));
    const source = a[2] === undefined ? a[0] : a[2];
    if (!isRange(source)) throw fail('#VALUE!');
    let total = 0;
    let count = 0;
    for (let r = 0; r < a[0].rows; r++) {
      for (let c = 0; c < a[0].cols; c++) {
        if (!test(a[0].at(a[0].r1 + r, a[0].c1 + c))) continue;
        const v = source.at(source.r1 + r, source.c1 + c);
        if (isErrorValue(v)) throw fail(v);
        if (typeof v === 'number') { total += v; count++; }
      }
    }
    if (!count) throw fail('#DIV/0!');
    return total / count;
  },

  /* text */
  CONCAT: (a) => flatValues(a).map(toText).join(''),
  CONCATENATE: (a) => {
    if (a.some(isRange)) throw fail('#VALUE!');
    return a.map(toText).join('');
  },
  LEFT: (a) => {
    needArgs(a, 1, 2);
    const n = a[1] === undefined ? 1 : toNumber(a[1]);
    if (n < 0) throw fail('#VALUE!');
    return toText(scalarArg(a[0])).slice(0, Math.floor(n));
  },
  RIGHT: (a) => {
    needArgs(a, 1, 2);
    const n = a[1] === undefined ? 1 : toNumber(a[1]);
    if (n < 0) throw fail('#VALUE!');
    const text = toText(scalarArg(a[0]));
    return n === 0 ? '' : text.slice(-Math.floor(n));
  },
  MID: (a) => {
    needArgs(a, 3);
    const start = toNumber(a[1]);
    const len = toNumber(a[2]);
    if (start < 1 || len < 0) throw fail('#VALUE!');
    return toText(scalarArg(a[0])).substr(Math.floor(start) - 1, Math.floor(len));
  },
  LEN: (a) => { needArgs(a, 1); return toText(scalarArg(a[0])).length; },
  TRIM: (a) => { needArgs(a, 1); return toText(scalarArg(a[0])).trim().replace(/ {2,}/g, ' '); },
  UPPER: (a) => { needArgs(a, 1); return toText(scalarArg(a[0])).toUpperCase(); },
  LOWER: (a) => { needArgs(a, 1); return toText(scalarArg(a[0])).toLowerCase(); },
  PROPER: (a) => {
    needArgs(a, 1);
    return toText(scalarArg(a[0])).toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (m, pre, ch) => pre + ch.toUpperCase());
  },

  /* dates (stored as serial day numbers, like Excel) */
  TODAY: (a, ev) => {
    needArgs(a, 0);
    const now = ev.now();
    return serialFromParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
  },
  NOW: (a, ev) => {
    needArgs(a, 0);
    const now = ev.now();
    const day = serialFromParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
    return day + (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()) / 86400;
  },
  DATE: (a) => {
    needArgs(a, 3);
    const [y, m, d] = a.map((x) => Math.trunc(toNumber(scalarArg(x))));
    if (y < 0 || y > 9999) throw fail('#NUM!');
    return serialFromParts(y, m, d);
  },
  YEAR: (a) => { needArgs(a, 1); return partsFromSerial(toSerial(scalarArg(a[0]))).y; },
  MONTH: (a) => { needArgs(a, 1); return partsFromSerial(toSerial(scalarArg(a[0]))).m; },
  DAY: (a) => { needArgs(a, 1); return partsFromSerial(toSerial(scalarArg(a[0]))).d; }
};

const LAZY = {
  IF: (thunks) => {
    needArgs(thunks, 2, 3);
    if (toBool(scalarArg(thunks[0]()))) return thunks[1]();
    return thunks.length > 2 ? thunks[2]() : false;
  },
  IFERROR: (thunks) => {
    needArgs(thunks, 2);
    try {
      const v = thunks[0]();
      if (isErrorValue(v)) return thunks[1]();
      return v;
    } catch (e) {
      if (e instanceof FormulaError) return thunks[1]();
      throw e;
    }
  }
};

export const SUPPORTED_FUNCTIONS = [...Object.keys(FUNCTIONS), ...Object.keys(LAZY)].sort();

// Functions whose result is a date, so the cell shows 2026-11-24 instead of 46350
const DATE_FUNCTIONS = new Set(['TODAY', 'DATE']);

function evaluate(node, ev) {
  switch (node.type) {
    case 'num':
    case 'str':
    case 'bool':
      return node.v;

    case 'ref': {
      const v = ev.valueAt(node.row, node.col);
      if (isErrorValue(v)) throw fail(v);
      return v;
    }

    case 'range':
      throw fail('#VALUE!'); // a range on its own, such as =A1:A3

    case 'neg':
      return -toNumber(evaluate(node.arg, ev));

    case 'pct':
      return toNumber(evaluate(node.arg, ev)) / 100;

    case 'bin': {
      const left = evaluate(node.left, ev);
      const right = evaluate(node.right, ev);
      switch (node.op) {
        case '+': return toNumber(left) + toNumber(right);
        case '-': return toNumber(left) - toNumber(right);
        case '*': return toNumber(left) * toNumber(right);
        case '/': {
          const d = toNumber(right);
          if (d === 0) throw fail('#DIV/0!');
          return toNumber(left) / d;
        }
        case '^': {
          const r = Math.pow(toNumber(left), toNumber(right));
          if (Number.isNaN(r)) throw fail('#NUM!');
          return r;
        }
        case '&': return toText(left) + toText(right);
        default: return compare(node.op, left, right);
      }
    }

    case 'call': {
      if (LAZY[node.name]) {
        return LAZY[node.name](node.args.map((arg) => () => evaluate(arg, ev)));
      }
      const fn = FUNCTIONS[node.name];
      if (!fn) throw fail('#NAME?');
      const wantsRanges = RANGE_FUNCTIONS.has(node.name);
      return fn(node.args.map((arg) => evaluateArg(arg, ev, wantsRanges)), ev);
    }

    default:
      throw fail('#ERR!');
  }
}

// Functions that work on groups of cells. For these, a single cell such as A1 counts as a
// range of one cell (so SUM(A1) ignores text, and COUNTIF(A1, ">0") works).
const RANGE_FUNCTIONS = new Set([
  'SUM', 'AVERAGE', 'MIN', 'MAX', 'COUNT', 'COUNTA', 'COUNTIF', 'SUMIF', 'AVERAGEIF',
  'CONCAT', 'AND', 'OR'
]);

function evaluateArg(node, ev, wantsRanges) {
  if (wantsRanges) {
    if (node.type === 'range') return makeRange(ev, node.r1, node.r2, node.c1, node.c2);
    if (node.type === 'ref') return makeRange(ev, node.row, node.row, node.col, node.col);
  }
  // everything else is one value; a range here (ABS(A1:A3)) is a #VALUE! error
  return evaluate(node, ev);
}

function compare(op, left, right) {
  const isNum = (v) => typeof v === 'number';
  let a = left;
  let b = right;
  // an empty cell equals 0 and "" depending on what it is compared with
  if (a === '' && isNum(b)) a = 0;
  if (b === '' && isNum(a)) b = 0;

  let cmp;
  if (isNum(a) && isNum(b)) cmp = a - b;
  else if (typeof a === 'boolean' && typeof b === 'boolean') cmp = Number(a) - Number(b);
  else {
    // numbers sort before text, text compares without regard to capitals
    const rank = (v) => (isNum(v) ? 0 : typeof v === 'boolean' ? 2 : 1);
    if (rank(a) !== rank(b)) cmp = rank(a) - rank(b);
    else {
      const x = toText(a).toLowerCase();
      const y = toText(b).toLowerCase();
      cmp = x < y ? -1 : x > y ? 1 : 0;
    }
  }

  switch (op) {
    case '=': return cmp === 0;
    case '<>': return cmp !== 0;
    case '<': return cmp < 0;
    case '>': return cmp > 0;
    case '<=': return cmp <= 0;
    default: return cmp >= 0;
  }
}

/* ---------------- public entry point ---------------- */

// Creates a calculator for one sheet.
//   sheet   { rows, cols, cells }  where cells is { "A1": "10", "B1": "=A1*2" }
//   options { now: () => Date }    (only used by tests, to fix the date)
// The calculator remembers every result, so each cell is worked out once.
// Create a new one (or call clear()) after the sheet has changed.
export function createCalculator(sheet, options = {}) {
  const memo = new Map();
  const stack = [];

  const ev = {
    now: options.now || (() => new Date()),
    inBounds: (row, col) => row >= 0 && col >= 0 && row < sheet.rows && col < sheet.cols,
    valueAt: (row, col) => cellValue(colToName(col) + (row + 1))
  };

  // '' | number | string | boolean | error text such as "#DIV/0!"
  function cellValue(addr) {
    const raw = sheet.cells[addr];
    if (raw === undefined || raw === null || raw === '') return '';
    if (typeof raw === 'string' && raw.trimStart()[0] === '=') return formulaValue(addr, raw);

    if (typeof raw === 'number') return raw;
    const text = String(raw);
    const n = Number(text);
    return text.trim() !== '' && !Number.isNaN(n) ? n : text;
  }

  function formulaValue(addr, raw) {
    if (memo.has(addr)) return memo.get(addr).value;
    if (stack.includes(addr)) return '#CYCLE!';

    stack.push(addr);
    let entry;
    try {
      const tree = parseFormula(raw.trimStart().slice(1));
      let value = evaluate(tree, ev);
      if (isRange(value)) value = '#VALUE!';
      if (typeof value === 'number' && !Number.isFinite(value)) value = '#ERR!';
      const isDate = tree.type === 'call' && DATE_FUNCTIONS.has(tree.name) && typeof value === 'number';
      entry = { value, isDate };
    } catch (e) {
      entry = { value: e instanceof FormulaError ? e.message : '#ERR!', isDate: false };
    } finally {
      stack.pop();
    }

    // A result that depends on a cycle that is still being worked out must not be remembered,
    // otherwise cells outside the cycle would keep a stale answer.
    if (!(entry.value === '#CYCLE!' && stack.length > 0)) memo.set(addr, entry);
    return entry.value;
  }

  return {
    // The raw value of a cell, formulas worked out
    value: (addr) => cellValue(String(addr).toUpperCase()),

    // The text to show in the cell
    display: (addr) => {
      const key = String(addr).toUpperCase();
      const v = cellValue(key);
      const entry = memo.get(key);
      if (entry && entry.isDate) return formatDateSerial(v);
      if (typeof v === 'number') return String(+v.toPrecision(12));
      if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
      return String(v);
    },

    clear: () => memo.clear()
  };
}
