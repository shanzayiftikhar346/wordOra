// cellFormat.js
// How a cell looks: bold / italic / underline, colors, alignment, wrap, font size and
// number format. Pure functions with no React, tested with `npm run test:cellformat`.
//
// A format is a small object kept with the sheet (sheet.formats["B2"] = {...}), so it is saved,
// reopened and moved with the cells. Only properties that differ from the default are stored:
//   b, i, u (true)        bold, italic, underline
//   color, bg ("#rrggbb") text color, cell background
//   align                 "left" | "center" | "right"
//   wrap (true)           wrap long text onto more lines
//   size (number)         font size in px
//   numFmt                "number" | "currency" | "percent" | "date" | "time" | "scientific"
//   decimals (0 to 10)    digits after the point
//   symbol                currency symbol, "$" if missing

import { formatDateSerial } from './formulaEngine.js';

export const NUMBER_FORMATS = [
  { id: 'general', label: 'General' },
  { id: 'number', label: 'Number' },
  { id: 'currency:$', label: 'Currency ($)' },
  { id: 'currency:€', label: 'Currency (€)' },
  { id: 'currency:£', label: 'Currency (£)' },
  { id: 'currency:Rs', label: 'Currency (Rs)' },
  { id: 'percent', label: 'Percentage' },
  { id: 'date', label: 'Date' },
  { id: 'time', label: 'Time' },
  { id: 'scientific', label: 'Scientific' }
];

export const FONT_SIZES = [10, 12, 14, 18, 24];
export const MAX_FORMAT_CELLS = 5000; // most cells one change may touch (keeps saved files small)

const ALIGNS = new Set(['left', 'center', 'right']);
const COLOR = /^#[0-9a-fA-F]{6}$/;
const NUM_FORMATS = new Set(['number', 'currency', 'percent', 'date', 'time', 'scientific']);

// Value of the select box for a format, and back
export const numFmtToChoice = (fmt) =>
  !fmt || !fmt.numFmt ? 'general' : fmt.numFmt === 'currency' ? 'currency:' + (fmt.symbol || '$') : fmt.numFmt;

export function choiceToChanges(choice) {
  if (choice === 'general') return { numFmt: null, symbol: null, decimals: null };
  if (choice.startsWith('currency:')) return { numFmt: 'currency', symbol: choice.slice(9), decimals: null };
  return { numFmt: choice, symbol: null, decimals: null };
}

// Applies `changes` to a format. null / undefined / false / "" remove a property.
// Anything that is not valid is dropped, so a bad value can never be saved.
export function mergeFormat(current, changes) {
  const next = { ...(current || {}) };

  for (const [key, value] of Object.entries(changes)) {
    const remove = value === null || value === undefined || value === false || value === '';
    if (remove) { delete next[key]; continue; }

    if ((key === 'b' || key === 'i' || key === 'u' || key === 'wrap') && value === true) next[key] = true;
    else if ((key === 'color' || key === 'bg') && typeof value === 'string' && COLOR.test(value)) next[key] = value.toLowerCase();
    else if (key === 'align' && ALIGNS.has(value)) next[key] = value;
    else if (key === 'size' && Number.isFinite(value) && value >= 6 && value <= 72) next[key] = Math.round(value);
    else if (key === 'numFmt' && NUM_FORMATS.has(value)) next[key] = value;
    else if (key === 'decimals' && Number.isInteger(value) && value >= 0 && value <= 10) next[key] = value;
    else if (key === 'symbol' && typeof value === 'string' && value.length <= 3) next[key] = value;
  }

  if (next.symbol && next.numFmt !== 'currency') delete next.symbol;
  return Object.keys(next).length ? next : null; // null: nothing left to store
}

// Same as an unformatted cell, for every format that changes nothing
export const isPlain = (fmt) => !fmt || Object.keys(fmt).length === 0;

/* ---------------- number formats ---------------- */

const shift = (n, by) => {
  const [m, e = '0'] = String(n).split('e');
  return Number(`${m}e${Number(e) + by}`);
};

// Rounds half away from zero, like a spreadsheet; returns the text of the absolute value
function fixed(abs, digits) {
  return shift(Math.round(shift(abs, digits)), -digits).toFixed(digits);
}

const withCommas = (text) => text.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

function withDecimals(abs, digits, thousands) {
  const text = fixed(abs, digits);
  if (!thousands) return text;
  const [whole, fraction] = text.split('.');
  return withCommas(whole) + (fraction !== undefined ? '.' + fraction : '');
}

// value: the calculated value of the cell. shown: the text the sheet would show without a format.
// Text, blanks, TRUE / FALSE and errors are always shown as they are.
export function formatDisplay(value, shown, fmt) {
  if (!fmt || !fmt.numFmt || typeof value !== 'number' || !Number.isFinite(value)) return shown;

  const digits = fmt.decimals ?? 2;
  const neg = value < 0;
  const abs = Math.abs(value);

  // beyond 15 digits a number cannot be written out exactly: show it the plain way
  if (abs >= 1e15 && fmt.numFmt !== 'scientific') return shown;

  switch (fmt.numFmt) {
    case 'number': {
      const text = withDecimals(abs, digits, true);
      return (neg && Number(fixed(abs, digits)) !== 0 ? '-' : '') + text;
    }
    case 'currency': {
      const text = withDecimals(abs, digits, true);
      const sign = neg && Number(fixed(abs, digits)) !== 0 ? '-' : '';
      const symbol = fmt.symbol || '$';
      return sign + symbol + (symbol.length > 1 ? ' ' : '') + text;
    }
    case 'percent': {
      const text = withDecimals(abs * 100, digits, false);
      return (neg && Number(text) !== 0 ? '-' : '') + text + '%';
    }
    case 'date':
      return Math.abs(value) < 2958466 ? formatDateSerial(value) : shown;
    case 'time': {
      const seconds = Math.round((value - Math.floor(value)) * 86400) % 86400;
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
    }
    case 'scientific': {
      const [mantissa, exponent] = value.toExponential(digits).split('e');
      const sign = exponent[0] === '-' ? '-' : '+';
      return `${mantissa}E${sign}${exponent.replace(/^[+-]/, '').padStart(2, '0')}`;
    }
    default:
      return shown;
  }
}

// CSS for a cell. The fill is a variable so the selection color can still show on top of it.
export function formatStyle(fmt) {
  if (isPlain(fmt)) return undefined;
  const style = {};
  if (fmt.b) style.fontWeight = 'bold';
  if (fmt.i) style.fontStyle = 'italic';
  if (fmt.u) style.textDecoration = 'underline';
  if (fmt.color) style.color = fmt.color;
  if (fmt.align) style.textAlign = fmt.align;
  if (fmt.size) style.fontSize = fmt.size + 'px';
  if (fmt.wrap) {
    style.whiteSpace = 'normal';
    style.overflowWrap = 'anywhere';
    style.lineHeight = '1.25';
    style.padding = '3px 6px';
  }
  return style;
}
