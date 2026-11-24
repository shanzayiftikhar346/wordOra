// Run with:  npm run test:sheetops
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCalculator } from './formulaEngine.js';
import {
  adjustFormula, shiftFormula, insertLines, deleteLines, sortBlock,
  filterValues, rowsHiddenByFilter, toCsv, parseCsv, csvToSheet
} from './sheetOps.js';

const sheet = (cells, rows = 20, cols = 8) => ({ rows, cols, cells });
const show = (s, addr) => createCalculator(s).display(addr);

test('formula references move when rows are inserted', () => {
  assert.equal(adjustFormula('=A3+B1', 'row', 1, 2), '=A5+B1'); // 2 rows inserted above row 2
  assert.equal(adjustFormula('=A1+A2', 'row', 5, 1), '=A1+A2'); // below: nothing changes
  assert.equal(adjustFormula('=$A$3', 'row', 0, 1), '=$A$4'); // absolute references move too
  assert.equal(adjustFormula('=SUM(A1:A3)', 'row', 1, 1), '=SUM(A1:A4)'); // inside a range: it grows
  assert.equal(adjustFormula('=SUM(A2:A3)', 'row', 0, 1), '=SUM(A3:A4)');
});

test('formula references move when columns are inserted', () => {
  assert.equal(adjustFormula('=B1+C1', 'col', 1, 1), '=C1+D1');
  assert.equal(adjustFormula('=SUM(A1:C1)', 'col', 1, 1), '=SUM(A1:D1)');
});

test('formula references after deleting rows', () => {
  assert.equal(adjustFormula('=A5', 'row', 1, -2), '=A3');
  assert.equal(adjustFormula('=A2', 'row', 1, -1), '=#REF!'); // its own row was deleted
  assert.equal(adjustFormula('=SUM(A1:A5)', 'row', 1, -1), '=SUM(A1:A4)'); // the range shrinks
  assert.equal(adjustFormula('=SUM(A2:A3)', 'row', 1, -2), '=SUM(#REF!)'); // the whole range is gone
  assert.equal(adjustFormula('=SUM(A2:A5)', 'row', 0, -2), '=SUM(A1:A3)');
});

test('text in quotes and function names are not changed', () => {
  assert.equal(adjustFormula('="A3"&A3', 'row', 0, 1), '="A3"&A4');
  assert.equal(adjustFormula('=LOG10(A1)', 'row', 0, 1), '=LOG10(A2)');
  assert.equal(adjustFormula('hello A3', 'row', 0, 1), 'hello A3'); // not a formula
});

test('shiftFormula: relative references follow, absolute ones stay', () => {
  assert.equal(shiftFormula('=A1+$B$1', 1, 0), '=A2+$B$1');
  assert.equal(shiftFormula('=A1+B$1', 2, 1), '=B3+C$1');
  assert.equal(shiftFormula('=SUM(A1:B2)', 1, 1), '=SUM(B2:C3)');
  assert.equal(shiftFormula('=A1', -1, 0), '=#REF!'); // would go above the sheet
});

test('inserting a row keeps formulas working', () => {
  const before = sheet({ A1: '10', A2: '20', A3: '=SUM(A1:A2)', B3: '=A3*2' });
  const after = insertLines(before, 'row', 1, 1); // a new row 2
  assert.equal(after.rows, 21);
  assert.equal(after.cells.A1, '10');
  assert.equal(after.cells.A2, undefined);
  assert.equal(after.cells.A3, '20');
  assert.equal(after.cells.A4, '=SUM(A1:A3)');
  assert.equal(after.cells.B4, '=A4*2');
  assert.equal(show(after, 'A4'), '30');
  assert.equal(show(after, 'B4'), '60');
  assert.equal(before.cells.A3, '=SUM(A1:A2)'); // the original was not changed
});

test('deleting a row keeps formulas working', () => {
  const before = sheet({ A1: '10', A2: '20', A3: '30', A4: '=SUM(A1:A3)' });
  const after = deleteLines(before, 'row', 1, 1);
  assert.equal(after.rows, 19);
  assert.equal(after.cells.A2, '30');
  assert.equal(after.cells.A3, '=SUM(A1:A2)');
  assert.equal(show(after, 'A3'), '40');
});

test('a formula that pointed at a deleted cell shows #REF!', () => {
  const before = sheet({ A1: '10', A2: '20', B1: '=A2*2' });
  const after = deleteLines(before, 'row', 1, 1);
  assert.equal(after.cells.B1, '=#REF!*2');
  assert.equal(show(after, 'B1'), '#REF!');
});

test('inserting and deleting columns', () => {
  const before = sheet({ A1: '1', B1: '2', C1: '=A1+B1' });
  const inserted = insertLines(before, 'col', 1, 1);
  assert.equal(inserted.cols, 9);
  assert.equal(inserted.cells.C1, '2');
  assert.equal(inserted.cells.D1, '=A1+C1');
  assert.equal(show(inserted, 'D1'), '3');

  const deleted = deleteLines(before, 'col', 0, 1);
  assert.equal(deleted.cells.A1, '2');
  assert.equal(deleted.cells.B1, '=#REF!+A1');
});

test('limits: cannot delete the last row, cannot grow past the maximum', () => {
  assert.throws(() => deleteLines(sheet({}, 1, 1), 'row', 0, 1), /at least one/);
  assert.throws(() => insertLines(sheet({}, 200, 5), 'row', 0, 1, { rows: 200, cols: 52 }), /more than 200/);
  assert.throws(() => deleteLines(sheet({}), 'row', 99, 1), /does not exist/);
});

test('sorting moves whole rows and keeps related data together', () => {
  const s = sheet({
    A1: 'Name', B1: 'Score',
    A2: 'Cara', B2: '70',
    A3: 'Ann', B3: '95',
    A4: 'Bob', B4: '82'
  });
  const asc = sortBlock(s, { top: 1, bottom: 3, left: 0, right: 1 }, 1, true);
  assert.deepEqual([asc.cells.A2, asc.cells.B2], ['Cara', '70']);
  assert.deepEqual([asc.cells.A3, asc.cells.B3], ['Bob', '82']);
  assert.deepEqual([asc.cells.A4, asc.cells.B4], ['Ann', '95']);
  assert.equal(asc.cells.A1, 'Name'); // header untouched
  assert.deepEqual(asc.order, [1, 3, 2]);

  const desc = sortBlock(s, { top: 1, bottom: 3, left: 0, right: 1 }, 1, false);
  assert.deepEqual([desc.cells.A2, desc.cells.B2], ['Ann', '95']);
  assert.deepEqual([desc.cells.A4, desc.cells.B4], ['Cara', '70']);
});

test('sorting: numbers sort as numbers, text without regard to capitals, blanks stay last', () => {
  const s = sheet({ A1: '10', A2: '9', A3: '', A4: '100', B1: 'b', B2: 'A', B3: '', B4: 'C' });
  const byNumber = sortBlock(s, { top: 0, bottom: 3, left: 0, right: 0 }, 0, true);
  assert.deepEqual([byNumber.cells.A1, byNumber.cells.A2, byNumber.cells.A3, byNumber.cells.A4], ['9', '10', '100', undefined]);
  const descNumber = sortBlock(s, { top: 0, bottom: 3, left: 0, right: 0 }, 0, false);
  assert.deepEqual([descNumber.cells.A1, descNumber.cells.A2, descNumber.cells.A3], ['100', '10', '9']);
  const byText = sortBlock(s, { top: 0, bottom: 3, left: 1, right: 1 }, 1, true);
  assert.deepEqual([byText.cells.B1, byText.cells.B2, byText.cells.B3], ['A', 'b', 'C']);
});

test('sorting keeps formulas working (references follow their row)', () => {
  const s = sheet({
    A1: '3', B1: '=A1*10',
    A2: '1', B2: '=A2*10',
    A3: '2', B3: '=A3*10'
  });
  const sorted = sortBlock(s, { top: 0, bottom: 2, left: 0, right: 1 }, 0, true);
  assert.deepEqual([sorted.cells.A1, sorted.cells.B1], ['1', '=A1*10']);
  assert.deepEqual([show(sorted, 'B1'), show(sorted, 'B2'), show(sorted, 'B3')], ['10', '20', '30']);
});

test('sorting is stable: equal values keep their order', () => {
  const s = sheet({ A1: '1', B1: 'first', A2: '1', B2: 'second', A3: '1', B3: 'third' });
  const sorted = sortBlock(s, { top: 0, bottom: 2, left: 0, right: 1 }, 0, true);
  assert.deepEqual([sorted.cells.B1, sorted.cells.B2, sorted.cells.B3], ['first', 'second', 'third']);
});

test('sorting by a column outside the block is refused', () => {
  assert.throws(() => sortBlock(sheet({}), { top: 0, bottom: 2, left: 0, right: 1 }, 5), /outside/);
});

test('filter: list of values and rows to hide (nothing is deleted)', () => {
  const s = sheet({ A1: 'red', A2: 'blue', A3: 'red', A4: 'green', A5: '' });
  const values = filterValues(s, 0, 0, 4);
  assert.deepEqual(values.find((v) => v.value === 'red'), { value: 'red', count: 2 });
  assert.equal(values.length, 4);

  const hidden = rowsHiddenByFilter(s, 0, 0, 4, new Set(['red']));
  assert.deepEqual(hidden, [1, 3, 4]);
  assert.deepEqual(rowsHiddenByFilter(s, 0, 0, 4, new Set(['red', 'blue', 'green', ''])), []);
  assert.equal(s.cells.A2, 'blue'); // data is untouched
});

test('filter works on calculated values', () => {
  const s = sheet({ A1: '=1+1', A2: '2', A3: '3' });
  assert.deepEqual(rowsHiddenByFilter(s, 0, 0, 2, new Set(['2'])), [2]);
});

test('CSV export: values, quoting, formulas mode', () => {
  const s = sheet({ A1: 'Name', B1: 'Note', A2: 'Ann', B2: 'says "hi", ok', A3: '=1+1', B3: '=A2&"!"' });
  assert.equal(toCsv(s), 'Name,Note\r\nAnn,"says ""hi"", ok"\r\n2,Ann!');
  assert.equal(toCsv(s, { mode: 'formulas' }), 'Name,Note\r\nAnn,"says ""hi"", ok"\r\n=1+1,"=A2&""!"""');
  assert.equal(toCsv(s, { delimiter: ';' }).split('\r\n')[0], 'Name;Note');
});

test('CSV export: text that looks like a formula cannot run elsewhere', () => {
  const s = sheet({ A1: '=cmd|x', B1: '@x', C1: '-5', D1: 'text' });
  // A1 is a formula that fails here (#NAME?), B1 is text; -5 is a real number and stays a number
  const line = toCsv(s);
  assert.equal(line, "#NAME?,'@x,-5,text");
});

test('CSV import: quotes, line breaks inside quotes, different separators', () => {
  assert.deepEqual(parseCsv('a,b\r\n1,2\r\n'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('"x,y","say ""hi""","line1\nline2"'), [['x,y', 'say "hi"', 'line1\nline2']]);
  assert.deepEqual(parseCsv('\uFEFFa,b'), [['a', 'b']]);
  assert.deepEqual(parseCsv('a,,c'), [['a', '', 'c']]);
});

test('CSV round trip keeps the data', () => {
  const s = sheet({ A1: 'Item', B1: 'Price', A2: 'Pen, blue', B2: '1.5', A3: 'He said "no"', B3: '2' });
  const back = csvToSheet(toCsv(s));
  assert.deepEqual(back.cells, s.cells);
  assert.equal(back.rows, 3);
  assert.equal(back.cols, 2);
});

test('CSV import refuses files that do not fit, and empty files', () => {
  assert.throws(() => csvToSheet(''), /empty/);
  assert.throws(() => csvToSheet('a,b\n1,2', { rows: 1, cols: 5 }), /1 rows|2 rows/);
  const wide = Array.from({ length: 60 }, (_, i) => i).join(',');
  assert.throws(() => csvToSheet(wide, { rows: 200, cols: 52 }), /60 columns/);
});

test('large sheet: insert, sort and export 2,000 rows quickly', () => {
  const cells = {};
  for (let r = 1; r <= 2000; r++) {
    cells['A' + r] = String((r * 7919) % 2003);
    cells['B' + r] = `=A${r}*2`;
  }
  const big = { rows: 2000, cols: 4, cells };
  const start = Date.now();
  const inserted = insertLines(big, 'row', 5, 1, { rows: 5000, cols: 52 });
  const sorted = sortBlock(inserted, { top: 0, bottom: 2000, left: 0, right: 1 }, 0, true);
  const csv = toCsv(sorted);
  assert.ok(csv.split('\r\n').length >= 2000);
  assert.ok(Date.now() - start < 3000, 'took ' + (Date.now() - start) + ' ms');
});
