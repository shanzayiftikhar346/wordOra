// Run with:  npm run test:manager
// The sheet manager: the part of the spreadsheet that the grid and the menu call.
import test from 'node:test';
import assert from 'node:assert/strict';
import manager, { createSheet, displayValue } from './CellReferenceManager.js';

let n = 0;
function newSheet(cells, rows = 10, cols = 5) {
  const sheet = createSheet(rows, cols, 'Test ' + n++);
  sheet.cells = { ...cells };
  const live = manager.claim(sheet, { isConnected: true });
  return { id: live.id, live: () => manager.sheets.get(live.id), show: (a) => displayValue(manager.sheets.get(live.id), a) };
}

test('recalculation after a cell changes', () => {
  const s = newSheet({ A1: '10', A2: '20', A3: '=SUM(A1:A2)' });
  assert.equal(s.show('A3'), '30');
  manager.setCell(s.id, 'A1', '50');
  assert.equal(s.show('A3'), '70');
});

test('insert rows: cells, formulas, sizes and dimensions follow', () => {
  const s = newSheet({ A1: '1', A2: '2', A3: '=A1+A2' });
  manager.setRowHeight(s.id, 2, 60); // row 3 is tall
  assert.equal(manager.insertLines(s.id, 'row', 1, 2), 2);
  const sheet = s.live();
  assert.equal(sheet.rows, 12);
  assert.equal(sheet.cells.A5, '=A1+A4');
  assert.equal(s.show('A5'), '3');
  assert.equal(sheet.rowHeights[4], 60); // the tall row moved with its cells
  assert.equal(sheet.rowHeights[2], undefined);
});

test('insert columns moves column widths', () => {
  const s = newSheet({ A1: '1', B1: '2', C1: '=A1+B1' });
  manager.setColWidth(s.id, 1, 200);
  manager.insertLines(s.id, 'col', 1, 1);
  assert.equal(s.live().cols, 6);
  assert.equal(s.live().colWidths[2], 200);
  assert.equal(s.show('D1'), '3');
});

test('insert refuses to pass the maximum size, with a readable message', () => {
  const s = newSheet({}, 200, 5);
  assert.throws(() => manager.insertLines(s.id, 'row', 0, 1), /more than 200 rows/);
  assert.equal(s.live().rows, 200);
});

test('delete rows: data, formulas and #REF!', () => {
  const s = newSheet({ A1: '10', A2: '20', A3: '30', B1: '=A2', B3: '=A3' });
  assert.equal(manager.linesHaveData(s.id, 'row', 1, 1), true);
  assert.equal(manager.linesHaveData(s.id, 'row', 5, 1), false);
  assert.equal(manager.deleteLines(s.id, 'row', 1, 1), -1);
  const sheet = s.live();
  assert.equal(sheet.rows, 9);
  assert.equal(sheet.cells.A2, '30');
  assert.equal(s.show('B1'), '#REF!'); // pointed at the deleted row
  assert.equal(s.show('B2'), '30'); // still follows its cell
});

test('delete the last remaining row is refused', () => {
  const s = newSheet({}, 1, 1);
  assert.throws(() => manager.deleteLines(s.id, 'row', 0, 1), /at least one/);
});

test('sort moves whole rows, formulas and row heights', () => {
  const s = newSheet({ A1: 'Name', B1: 'Score', A2: 'Cara', B2: '70', A3: 'Ann', B3: '95', C3: '=B3*2', A4: 'Bob', B4: '82' });
  manager.setRowHeight(s.id, 2, 80); // Ann's row
  manager.sortBlock(s.id, { top: 1, bottom: 3, left: 0, right: 2 }, 1, false);
  const sheet = s.live();
  assert.deepEqual([sheet.cells.A2, sheet.cells.B2], ['Ann', '95']);
  assert.deepEqual([sheet.cells.A3, sheet.cells.B3], ['Bob', '82']);
  assert.deepEqual([sheet.cells.A4, sheet.cells.B4], ['Cara', '70']);
  assert.equal(sheet.cells.C2, '=B2*2'); // Ann's formula moved with her
  assert.equal(s.show('C2'), '190');
  assert.equal(sheet.rowHeights[1], 80);
  assert.equal(sheet.rowHeights[2], undefined);
  assert.equal(sheet.cells.A1, 'Name');
});

test('usedExtent', () => {
  assert.deepEqual(manager.usedExtent(newSheet({}).id), { row: -1, col: -1 });
  assert.deepEqual(manager.usedExtent(newSheet({ B3: 'x', A1: 'y', D2: '' }).id), { row: 2, col: 1 });
});

test('a saved sheet (snapshot) keeps everything after the changes', () => {
  const s = newSheet({ A1: '1', A2: '=A1+1' });
  manager.insertLines(s.id, 'row', 0, 1);
  const saved = JSON.parse(JSON.stringify(manager.snapshot(s.id)));
  const reopened = manager.claim(saved, { isConnected: true });
  assert.equal(reopened.rows, 11);
  assert.equal(displayValue(reopened, 'A3'), '2');
});

/* ---------------- formats ---------------- */

const range = (r1, r2, c1, c2) => ({ r1, r2, c1, c2 });

test('format a range, show numbers formatted, keep the real value', () => {
  const s = newSheet({ A1: '1234.5', A2: '0.256', B1: '=A1*2' });
  manager.formatRange(s.id, range(0, 0, 0, 1), { numFmt: 'currency', symbol: '€', b: true });
  manager.formatRange(s.id, range(1, 1, 0, 0), { numFmt: 'percent', decimals: 1 });
  assert.equal(s.show('A1'), '€1,234.50');
  assert.equal(s.show('B1'), '€2,469.00'); // a formula result is formatted too
  assert.equal(s.show('A2'), '25.6%');
  assert.equal(s.live().cells.A1, '1234.5'); // the cell still holds the number
  assert.equal(manager.getFormat(s.id, 'A1').b, true);
  manager.formatRange(s.id, range(0, 0, 0, 0), { b: false });
  assert.equal(manager.getFormat(s.id, 'A1').b, undefined);
});

test('clearing the last property removes the format; clearFormats removes them all', () => {
  const s = newSheet({ A1: '1' });
  manager.formatRange(s.id, range(0, 0, 0, 0), { i: true });
  manager.formatRange(s.id, range(0, 0, 0, 0), { i: false });
  assert.equal(manager.getFormat(s.id, 'A1'), null);
  assert.deepEqual(s.live().formats, {});
  manager.formatRange(s.id, range(0, 2, 0, 2), { bg: '#ffff00' });
  assert.equal(Object.keys(s.live().formats).length, 9);
  manager.clearFormats(s.id, range(0, 2, 0, 2));
  assert.deepEqual(s.live().formats, {});
});

test('formatting too many cells at once is refused', () => {
  const s = newSheet({}, 200, 52);
  assert.throws(() => manager.formatRange(s.id, range(0, 199, 0, 51), { b: true }), /fewer cells/);
  assert.deepEqual(s.live().formats, {});
});

test('formats move with their cells when rows and columns are inserted or deleted', () => {
  const s = newSheet({ A1: '1', A2: '2', B2: '3' });
  manager.formatRange(s.id, range(1, 1, 0, 1), { b: true }); // row 2
  manager.insertLines(s.id, 'row', 0, 1);
  assert.deepEqual(Object.keys(s.live().formats).sort(), ['A3', 'B3']);
  manager.insertLines(s.id, 'col', 0, 1);
  assert.deepEqual(Object.keys(s.live().formats).sort(), ['B3', 'C3']);
  manager.deleteLines(s.id, 'row', 2, 1); // delete the formatted row
  assert.deepEqual(s.live().formats, {});
});

test('formats follow their rows when sorting', () => {
  const s = newSheet({ A1: '3', A2: '1', A3: '2' });
  manager.formatRange(s.id, range(0, 0, 0, 0), { color: '#ff0000' }); // the 3
  manager.sortBlock(s.id, { top: 0, bottom: 2, left: 0, right: 0 }, 0, true);
  assert.equal(s.live().cells.A3, '3');
  assert.deepEqual(Object.keys(s.live().formats), ['A3']);
  assert.equal(manager.getFormat(s.id, 'A3').color, '#ff0000');
});

test('a sheet from a saved document is cleaned: bad formats, outside cells and odd values are dropped', () => {
  const live = manager.claim({
    id: 'evil-' + n++, name: 'Evil', rows: 3, cols: 3,
    cells: { A1: 'ok', B2: 7, Z99: 'outside', 'not an address': 'x', C3: { nested: true }, A2: 'y'.repeat(9000) },
    formats: {
      A1: { b: true, color: 'url(javascript:alert(1))', bg: '#00ff00', evil: 'x' },
      Z99: { b: true },
      B2: { align: 'diagonal' },
      C1: 'not an object'
    }
  }, { isConnected: true });
  assert.equal(live.cells.A1, 'ok');
  assert.equal(live.cells.B2, '7');
  assert.equal(live.cells.Z99, undefined);
  assert.equal(live.cells['not an address'], undefined);
  assert.equal(live.cells.C3, undefined);
  assert.equal(live.cells.A2.length, 5000);
  assert.deepEqual(live.formats, { A1: { b: true, bg: '#00ff00' } });
});

/* ---------------- saving and reopening ---------------- */

// A very small stand-in for the editor's element, enough for syncDom / readDom
function fakeEditor(...sheetIds) {
  const nodes = sheetIds.map((id) => {
    const attrs = {};
    return { dataset: { sheetId: id }, setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: (k) => attrs[k] ?? null };
  });
  return { nodes, root: { querySelectorAll: () => nodes } };
}

test('a spreadsheet survives save and reopen: cells, formulas, formats, sizes', () => {
  const s = newSheet({ A1: '10', A2: '20', A3: '=SUM(A1:A2)' });
  manager.formatRange(s.id, range(2, 2, 0, 0), { b: true, numFmt: 'currency' });
  manager.setColWidth(s.id, 0, 150);
  manager.insertLines(s.id, 'row', 0, 1);

  const editor = fakeEditor(s.id);
  manager.syncDom(editor.root); // what happens just before the document is saved

  // the page is reloaded: the manager knows nothing, only the saved element is left
  const text = editor.nodes[0].getAttribute('data-wo-sheet');
  const saved = { dataset: {}, getAttribute: (k) => (k === 'data-wo-sheet' ? text : null) };
  const value = manager.readDom(saved);
  const reopened = manager.claim(value, { isConnected: true });

  assert.equal(reopened.cells.A4, '=SUM(A2:A3)');
  assert.equal(displayValue(reopened, 'A4'), '$30.00');
  assert.equal(reopened.colWidths[0], 150);
  assert.equal(reopened.rows, 11);
  assert.equal(reopened.formats.A4.b, true);
});

test('readDom: nothing saved, damaged data or the wrong kind of data gives null', () => {
  const node = (text) => ({ getAttribute: () => text });
  assert.equal(manager.readDom(node(null)), null);
  assert.equal(manager.readDom(node('{ not json')), null);
  assert.equal(manager.readDom(node('[1,2]')), null);
  assert.equal(manager.readDom(node('"text"')), null);
  assert.equal(manager.readDom(null), null);
});

/* ---------------- filter, import ---------------- */

test('filter hides rows without deleting them, and stays until changed', () => {
  const s = newSheet({ A1: 'Fruit', A2: 'apple', A3: 'pear', A4: 'apple', B2: '1', B3: '2', B4: '3' });
  manager.setFilter(s.id, { col: 0, top: 1, bottom: 3, allowed: ['apple'] });
  assert.deepEqual([...manager.hiddenRows(s.id)], [2]);
  assert.equal(s.live().cells.A3, 'pear'); // still there

  manager.setCell(s.id, 'A4', 'plum'); // editing a visible row does not hide it at once
  assert.deepEqual([...manager.hiddenRows(s.id)], [2]);

  manager.setFilter(s.id, { col: 0, top: 1, bottom: 3, allowed: ['apple', 'pear', 'plum'] });
  assert.deepEqual([...manager.hiddenRows(s.id)], []);
  manager.setFilter(s.id, { col: 0, top: 1, bottom: 3, allowed: ['pear'] });
  manager.clearFilter(s.id);
  assert.equal(s.live().filter, null);
  assert.deepEqual([...manager.hiddenRows(s.id)], []);
});

test('filter outside the sheet is refused', () => {
  const s = newSheet({ A1: 'x' });
  assert.throws(() => manager.setFilter(s.id, { col: 9, top: 0, bottom: 1, allowed: [] }), /outside/);
  assert.throws(() => manager.setFilter(s.id, { col: 0, top: 5, bottom: 2, allowed: [] }), /outside/);
});

test('inserting, deleting rows or sorting clears the filter', () => {
  const s = newSheet({ A1: 'h', A2: 'a', A3: 'b' });
  manager.setFilter(s.id, { col: 0, top: 1, bottom: 2, allowed: ['a'] });
  manager.insertLines(s.id, 'row', 0, 1);
  assert.equal(s.live().filter, null);

  manager.setFilter(s.id, { col: 0, top: 2, bottom: 3, allowed: ['a'] });
  manager.sortBlock(s.id, { top: 1, bottom: 3, left: 0, right: 0 }, 0, true);
  assert.equal(s.live().filter, null);
});

test('a filter survives save and reopen, and a damaged filter is dropped', () => {
  const s = newSheet({ A1: 'h', A2: 'a', A3: 'b' });
  manager.setFilter(s.id, { col: 0, top: 1, bottom: 2, allowed: ['a'] });
  const reopened = manager.claim(JSON.parse(JSON.stringify(manager.snapshot(s.id))), { isConnected: true });
  assert.deepEqual(reopened.filter, { col: 0, top: 1, bottom: 2, allowed: ['a'], hidden: [2] });

  const bad = (filter) => manager.claim({ id: 'f' + n++, rows: 5, cols: 5, cells: {}, filter }, { isConnected: true }).filter;
  assert.equal(bad({ col: 99, top: 0, bottom: 1, allowed: [], hidden: [] }), null);
  assert.equal(bad({ col: 0, top: 3, bottom: 1, allowed: [], hidden: [] }), null);
  assert.equal(bad('x'), null);
  assert.equal(bad({ col: 0, top: 0, bottom: 1, allowed: 'a', hidden: [] }), null);
  assert.deepEqual(bad({ col: 0, top: 1, bottom: 2, allowed: ['a', 5], hidden: [1, 7, 'x', 1] }).hidden, [1]);
});

test('import replaces the contents; the sheet never gets smaller; formats and filter are reset', () => {
  const s = newSheet({ A1: 'old' }, 10, 5);
  manager.formatRange(s.id, range(0, 0, 0, 0), { b: true });
  manager.setRowHeight(s.id, 0, 90);
  manager.setFilter(s.id, { col: 0, top: 0, bottom: 1, allowed: [] });
  manager.replaceContents(s.id, { rows: 3, cols: 2, cells: { A1: 'x', B2: '=1+1' } });
  const sheet = s.live();
  assert.equal(sheet.rows, 10);
  assert.equal(sheet.cols, 5);
  assert.deepEqual(sheet.cells, { A1: 'x', B2: '=1+1' });
  assert.deepEqual(sheet.formats, {});
  assert.equal(sheet.filter, null);
  assert.deepEqual(sheet.rowHeights, {});
  manager.replaceContents(s.id, { rows: 300, cols: 100, cells: {} }); // bigger than allowed: capped
  assert.equal(s.live().rows, 200);
  assert.equal(s.live().cols, 52);
});

/* ---------------- size and place in the page ---------------- */

test('setSize keeps the cells, formats and sizes of rows and columns untouched', () => {
  const s = newSheet({ A1: '1', A2: '=A1+1' });
  manager.formatRange(s.id, range(0, 0, 0, 0), { b: true });
  manager.setColWidth(s.id, 0, 140);
  manager.setRowHeight(s.id, 1, 50);
  manager.setSize(s.id, { width: 480, height: 300, offsetX: 20, offsetY: 8 });
  const sheet = s.live();
  assert.deepEqual([sheet.width, sheet.height, sheet.offsetX, sheet.offsetY], [480, 300, 20, 8]);
  assert.deepEqual(sheet.cells, { A1: '1', A2: '=A1+1' });
  assert.equal(sheet.formats.A1.b, true);
  assert.equal(sheet.colWidths[0], 140);
  assert.equal(sheet.rowHeights[1], 50);
  assert.equal(s.show('A2'), '2');
});

test('setSize only keeps sensible numbers; null goes back to automatic', () => {
  const s = newSheet({});
  manager.setSize(s.id, { width: 10, height: 99999, offsetX: -5, offsetY: 'x' });
  assert.deepEqual([s.live().width, s.live().height, s.live().offsetX, s.live().offsetY], [260, 4000, 0, null]);
  manager.setSize(s.id, { width: null, height: null, offsetX: null, offsetY: null });
  assert.deepEqual([s.live().width, s.live().height, s.live().offsetX, s.live().offsetY], [null, null, null, null]);
});

test('a sheet saved before sizes existed opens with automatic size', () => {
  const live = manager.claim({ id: 'old-' + n++, rows: 4, cols: 4, cells: { A1: 'x' } }, { isConnected: true });
  assert.deepEqual([live.width, live.height, live.offsetX, live.offsetY], [null, null, null, null]);
});

test('the size survives save and reopen, and a damaged size is cleaned', () => {
  const s = newSheet({ A1: 'x' });
  manager.setSize(s.id, { width: 500, height: 320, offsetX: 40, offsetY: 0 });
  const editor = fakeEditor(s.id);
  manager.syncDom(editor.root);
  const text = editor.nodes[0].getAttribute('data-wo-sheet');
  const reopened = manager.claim(manager.readDom({ getAttribute: () => text }), { isConnected: true });
  assert.deepEqual([reopened.width, reopened.height, reopened.offsetX, reopened.offsetY], [500, 320, 40, 0]);

  const tampered = manager.claim(
    { id: 'bad-' + n++, rows: 3, cols: 3, cells: {}, width: '999', height: { a: 1 }, offsetX: 1e12, offsetY: -1 },
    { isConnected: true }
  );
  assert.deepEqual([tampered.width, tampered.height, tampered.offsetX, tampered.offsetY], [null, null, 4000, 0]);
});
