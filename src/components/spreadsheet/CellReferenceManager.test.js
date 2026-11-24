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
