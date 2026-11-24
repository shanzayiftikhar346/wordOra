// Run with:  npm run test:templates
import test from 'node:test';
import assert from 'node:assert/strict';
import manager, { displayValue } from '../../../components/spreadsheet/CellReferenceManager.js';
import { createCalculator } from '../../../components/spreadsheet/formulaEngine.js';
import { spreadsheetTemplates as templates } from './spreadsheetTemplates.js';

const get = (id) => templates.find((t) => t.id === id);
const open = (t) => manager.claim(JSON.parse(JSON.stringify(t.sheet)), { isConnected: true });
const shown = (t, addr) => displayValue(open(t), addr);

test('the eight requested templates and a blank spreadsheet exist', () => {
  const names = templates.map((t) => t.name);
  for (const wanted of ['Budget Tracker', 'Monthly Expenses', 'Attendance Sheet', 'Grade Calculator', 'Invoice', 'Project Tracker', 'Inventory', 'Sales Report', 'Blank Spreadsheet']) {
    assert.ok(names.includes(wanted), wanted + ' is missing');
  }
  assert.ok(templates.every((t) => t.type === 'Spreadsheet'));
  assert.equal(new Set(templates.map((t) => t.id)).size, templates.length);
  assert.equal(new Set(templates.map((t) => t.sheet.id)).size, templates.length);
});

test('no cell of any template shows an error', () => {
  for (const t of templates) {
    const calc = createCalculator(t.sheet);
    for (const addr of Object.keys(t.sheet.cells)) {
      const text = calc.display(addr);
      assert.ok(!text.startsWith('#'), `${t.name} ${addr} shows ${text}`);
    }
  }
});

test('every template survives being opened (cleaned) without losing cells or formats', () => {
  for (const t of templates) {
    const sheet = open(t);
    assert.deepEqual(Object.keys(sheet.cells).sort(), Object.keys(t.sheet.cells).sort(), t.name);
    assert.deepEqual(Object.keys(sheet.formats).sort(), Object.keys(t.sheet.formats).sort(), t.name);
  }
});

test('Budget Tracker adds up', () => {
  const t = get('budget-tracker');
  assert.equal(shown(t, 'B11'), '$2,450.00');
  assert.equal(shown(t, 'C11'), '$2,440.00');
  assert.equal(shown(t, 'D11'), '$10.00');
  assert.equal(shown(t, 'E5'), 'Over budget'); // food: 455 of 400
  assert.equal(shown(t, 'E4'), 'On track');
  assert.equal(shown(t, 'B14'), '$560.00'); // income 3000 - 2440 spent
});

test('Monthly Expenses: totals by category match the grand total', () => {
  const t = get('monthly-expenses');
  assert.equal(shown(t, 'D14'), '$1,362.20');
  assert.equal(shown(t, 'G4'), '$1,002.30'); // Bills
  assert.equal(shown(t, 'G5'), '$201.90'); // Food
  assert.equal(shown(t, 'G8'), '$1,362.20'); // all categories add up to the total
  assert.equal(shown(t, 'H8'), '100%');
});

test('Attendance Sheet counts present and absent', () => {
  const t = get('attendance-sheet');
  assert.equal(shown(t, 'L4'), '10');
  assert.equal(shown(t, 'N4'), '100%');
  assert.equal(shown(t, 'L5'), '8'); // Bilal: 2 absences
  assert.equal(shown(t, 'M5'), '2');
  assert.equal(shown(t, 'N5'), '80%');
  assert.equal(shown(t, 'B12'), '7'); // present on day 1 (one student was absent)
});

test('Grade Calculator: weights, letter grades, class statistics', () => {
  const t = get('grade-calculator');
  assert.equal(shown(t, 'E4'), '100%'); // the weights add up
  assert.equal(shown(t, 'E6'), '92.0'); // 92*.3 + 88*.3 + 95*.4
  assert.equal(shown(t, 'F6'), 'A');
  assert.equal(shown(t, 'F7'), 'C');
  assert.equal(shown(t, 'F8'), 'D'); // 61
  assert.equal(shown(t, 'F11'), 'F');
  assert.equal(shown(t, 'E14'), '97.0'); // highest
  const sheet = open(t);
  for (const addr of ['B7', 'C7', 'D7']) manager.setCell(sheet.id, addr, '95'); // new scores recalculate the grade
  assert.equal(displayValue(sheet, 'E7'), '95.0');
  assert.equal(displayValue(sheet, 'F7'), 'A');
  assert.equal(displayValue(sheet, 'E13'), '79.0'); // and the class average: (92+95+61+83.7+97+45.1)/6
});

test('Invoice: line amounts, tax and total; dates are calculated', () => {
  const t = get('invoice');
  assert.equal(shown(t, 'D10'), '$1,500.00');
  assert.equal(shown(t, 'D12'), '$300.00');
  assert.equal(shown(t, 'D15'), '$2,610.00');
  assert.equal(shown(t, 'D17'), '$261.00');
  assert.equal(shown(t, 'D18'), '$2,871.00');
  assert.match(shown(t, 'B6'), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(shown(t, 'B7'), /^\d{4}-\d{2}-\d{2}$/);
});

test('Project Tracker: counts, progress and days left (dates typed as text)', () => {
  const t = get('project-tracker');
  assert.equal(shown(t, 'B12'), '6');
  assert.equal(shown(t, 'B13'), '2');
  assert.equal(shown(t, 'B14'), '2');
  assert.equal(shown(t, 'B15'), '2');
  assert.equal(shown(t, 'B16'), '47%'); // (1 + 1 + .6 + .2) / 6
  assert.equal(shown(t, 'G5'), ''); // finished tasks have no days left
  assert.match(shown(t, 'G7'), /^-?\d+$/);
});

test('Inventory: stock value and reorder flags', () => {
  const t = get('inventory');
  assert.equal(shown(t, 'F5'), '$300.00');
  assert.equal(shown(t, 'G5'), 'OK');
  assert.equal(shown(t, 'G6'), 'Reorder');
  assert.equal(shown(t, 'G10'), 'Reorder'); // at the reorder level counts
  assert.equal(shown(t, 'B13'), '3');
  assert.equal(shown(t, 'B14'), '$926.70');
});

test('Sales Report: totals, average and change', () => {
  const t = get('sales-report');
  assert.equal(shown(t, 'E4'), '$9,100.00');
  assert.equal(shown(t, 'E10'), '$66,350.00');
  assert.equal(shown(t, 'E12'), '$13,400.00');
  assert.equal(shown(t, 'F4'), '');
  assert.equal(shown(t, 'F5'), '6.0%'); // (9650 - 9100) / 9100
});

test('the document of each template carries the sheet and a preview table', () => {
  for (const t of templates) {
    const match = /<div class="wo-sheet" contenteditable="false" data-wo-sheet="([^"]*)">/.exec(t.content);
    assert.ok(match, t.name + ': no sheet element');
    const json = match[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    assert.deepEqual(JSON.parse(json), t.sheet, t.name);
    assert.ok(t.content.includes('<table'), t.name + ': no preview table');
    assert.ok(t.content.startsWith('<h1>'));
  }
});

test('the preview table shows formatted values', () => {
  assert.ok(get('budget-tracker').content.includes('$2,450.00'));
  assert.ok(get('grade-calculator').content.includes('>92.0<'));
});

test('the server keeps the sheet when it cleans the HTML of a template', async () => {
  let sanitize;
  try {
    ({ sanitizeContent: sanitize } = await import('../../../../server/src/utils/sanitize.js'));
  } catch {
    return; // the server's packages are not installed here: nothing to check
  }
  for (const t of templates) {
    const cleaned = sanitize(t.content);
    assert.ok(cleaned.includes('data-wo-sheet='), t.name);
    assert.ok(cleaned.includes('class="wo-sheet"'), t.name);
    // and what comes back is still the same sheet
    const fake = { getAttribute: (k) => (k === 'data-wo-sheet' ? /data-wo-sheet="([^"]*)"/.exec(cleaned)[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : null) };
    assert.deepEqual(manager.readDom(fake), t.sheet, t.name);
  }
});
