// Run with:  npm run test:cellformat
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDisplay, mergeFormat, formatStyle, numFmtToChoice, choiceToChanges, isPlain } from './cellFormat.js';

const f = (value, fmt) => formatDisplay(value, String(value), fmt);

test('number: decimals, thousands, rounding half away from zero', () => {
  assert.equal(f(1234567.891, { numFmt: 'number' }), '1,234,567.89');
  assert.equal(f(1234.5, { numFmt: 'number', decimals: 0 }), '1,235');
  assert.equal(f(-1234.5, { numFmt: 'number', decimals: 0 }), '-1,235');
  assert.equal(f(2.675, { numFmt: 'number', decimals: 2 }), '2.68');
  assert.equal(f(0.5, { numFmt: 'number', decimals: 0 }), '1');
  assert.equal(f(-0.001, { numFmt: 'number', decimals: 2 }), '0.00'); // no "-0.00"
  assert.equal(f(1e21, { numFmt: 'number', decimals: 0 }), '1e+21'); // too large to write out: shown as is
  assert.equal(f(0.0000001, { numFmt: 'number', decimals: 8 }), '0.00000010');
});

test('currency: symbols, decimals, negative numbers', () => {
  assert.equal(f(1234.5, { numFmt: 'currency' }), '$1,234.50');
  assert.equal(f(-1234.5, { numFmt: 'currency', symbol: '€' }), '-€1,234.50');
  assert.equal(f(99.999, { numFmt: 'currency', symbol: '£', decimals: 1 }), '£100.0');
  assert.equal(f(1500, { numFmt: 'currency', symbol: 'Rs', decimals: 0 }), 'Rs 1,500');
});

test('percentage', () => {
  assert.equal(f(0.256, { numFmt: 'percent' }), '25.60%');
  assert.equal(f(0.256, { numFmt: 'percent', decimals: 0 }), '26%');
  assert.equal(f(0.07, { numFmt: 'percent', decimals: 0 }), '7%'); // no 7.000000000000001
  assert.equal(f(-0.5, { numFmt: 'percent', decimals: 1 }), '-50.0%');
  assert.equal(f(1, { numFmt: 'percent', decimals: 0 }), '100%');
});

test('date and time (spreadsheet serial numbers)', () => {
  assert.equal(f(36526, { numFmt: 'date' }), '2000-01-01');
  assert.equal(f(46082, { numFmt: 'date' }), '2026-03-01');
  assert.equal(f(0.5, { numFmt: 'time' }), '12:00:00');
  assert.equal(f(0.75, { numFmt: 'time' }), '18:00:00');
  assert.equal(f(46082.25, { numFmt: 'time' }), '06:00:00');
  assert.equal(f(0.999999, { numFmt: 'time' }), '00:00:00'); // rounds up to the next day
  assert.equal(f(45000.5, { numFmt: 'date' }), '2023-03-15');
});

test('scientific', () => {
  assert.equal(f(12345, { numFmt: 'scientific' }), '1.23E+04');
  assert.equal(f(0.00012, { numFmt: 'scientific', decimals: 1 }), '1.2E-04');
  assert.equal(f(1e100, { numFmt: 'scientific', decimals: 0 }), '1E+100');
  assert.equal(f(0, { numFmt: 'scientific' }), '0.00E+00');
});

test('text, blanks, booleans and errors are shown as they are', () => {
  const fmt = { numFmt: 'currency' };
  assert.equal(formatDisplay('hello', 'hello', fmt), 'hello');
  assert.equal(formatDisplay('', '', fmt), '');
  assert.equal(formatDisplay(true, 'TRUE', fmt), 'TRUE');
  assert.equal(formatDisplay('#DIV/0!', '#DIV/0!', fmt), '#DIV/0!');
  assert.equal(formatDisplay(5, '5', undefined), '5');
  assert.equal(formatDisplay(5, '5', {}), '5');
  assert.equal(formatDisplay(Infinity, '#ERR!', fmt), '#ERR!');
});

test('mergeFormat: set, toggle off, drop invalid, remove empty', () => {
  let fmt = mergeFormat(null, { b: true, color: '#FF0000', align: 'center', size: 14 });
  assert.deepEqual(fmt, { b: true, color: '#ff0000', align: 'center', size: 14 });
  fmt = mergeFormat(fmt, { b: false, align: null });
  assert.deepEqual(fmt, { color: '#ff0000', size: 14 });
  assert.equal(mergeFormat(fmt, { color: null, size: null }), null); // nothing left: not stored

  // invalid values are ignored
  assert.equal(mergeFormat(null, { color: 'red' }), null);
  assert.equal(mergeFormat(null, { color: 'url(javascript:alert(1))' }), null);
  assert.equal(mergeFormat(null, { align: 'diagonal' }), null);
  assert.equal(mergeFormat(null, { size: 9999 }), null);
  assert.equal(mergeFormat(null, { numFmt: 'bogus' }), null);
  assert.equal(mergeFormat(null, { decimals: 99 }), null);
  assert.equal(mergeFormat(null, { evil: 'x', b: 'yes' }), null);
});

test('currency symbol only lives with the currency format', () => {
  assert.deepEqual(mergeFormat(null, { numFmt: 'currency', symbol: '€' }), { numFmt: 'currency', symbol: '€' });
  assert.deepEqual(mergeFormat({ numFmt: 'currency', symbol: '€' }, { numFmt: 'percent' }), { numFmt: 'percent' });
});

test('number format choices for the select box', () => {
  assert.equal(numFmtToChoice(null), 'general');
  assert.equal(numFmtToChoice({ numFmt: 'currency', symbol: '€' }), 'currency:€');
  assert.equal(numFmtToChoice({ numFmt: 'percent' }), 'percent');
  assert.deepEqual(choiceToChanges('currency:Rs'), { numFmt: 'currency', symbol: 'Rs', decimals: null });
  assert.deepEqual(choiceToChanges('general'), { numFmt: null, symbol: null, decimals: null });
  const round = mergeFormat({ numFmt: 'number', decimals: 4 }, choiceToChanges('percent'));
  assert.deepEqual(round, { numFmt: 'percent' }); // decimals start again from the default
});

test('formatStyle gives CSS only for what is set', () => {
  assert.equal(formatStyle(null), undefined);
  assert.equal(isPlain({}), true);
  assert.deepEqual(formatStyle({ b: true, i: true, u: true, color: '#112233', align: 'right', size: 18 }), {
    fontWeight: 'bold', fontStyle: 'italic', textDecoration: 'underline', color: '#112233', textAlign: 'right', fontSize: '18px'
  });
  assert.equal(formatStyle({ wrap: true }).whiteSpace, 'normal');
  assert.equal(formatStyle({ numFmt: 'percent' }) && Object.keys(formatStyle({ numFmt: 'percent' })).length, 0);
});
