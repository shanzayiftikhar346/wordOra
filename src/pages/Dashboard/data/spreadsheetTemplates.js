// Spreadsheet templates for the dashboard (and File > New).
// Each one is a real, editable spreadsheet: the cells, formulas and formats below are the
// sheet itself. The template's `content` is a document that holds that sheet exactly the
// way the editor saves one (see CellReferenceManager.syncDom), plus a plain table as a preview.

import { createCalculator, colToName } from '../../../components/spreadsheet/formulaEngine.js';
import { formatDisplay } from '../../../components/spreadsheet/cellFormat.js';

const BLUE = '#2b579a';
const HEADER = { b: true, bg: '#dbe6f7' };
const TOTAL = { b: true, bg: '#eef2f9' };
const TITLE = { b: true, size: 18, color: BLUE };
const MONEY = { numFmt: 'currency', symbol: '$' };
const PERCENT = { numFmt: 'percent', decimals: 0 };

// rows: arrays of cell contents, starting at A{startRow}. null / undefined / '' leave a cell empty.
function grid(startRow, rows) {
  const cells = {};
  rows.forEach((row, r) => {
    row.forEach((value, c) => {
      if (value !== null && value !== undefined && value !== '') cells[colToName(c) + (startRow + r)] = String(value);
    });
  });
  return cells;
}

// Formats for a block of cells: style('A3:E3', HEADER) style('B4:B10', MONEY)
function style(formats, range, format) {
  const [from, to = from] = range.split(':');
  const parse = (a) => ({ col: [...a.replace(/\d/g, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1, row: parseInt(a.replace(/\D/g, ''), 10) });
  const a = parse(from);
  const b = parse(to);
  for (let r = a.row; r <= b.row; r++) {
    for (let c = a.col; c <= b.col; c++) {
      const key = colToName(c) + r;
      formats[key] = { ...(formats[key] || {}), ...format };
    }
  }
}

function sheet(id, name, rows, cols, cells, formats, colWidths = {}) {
  return { id, name, rows, cols, cells, colWidths, rowHeights: {}, formats, filter: null };
}

/* ---------------- the templates ---------------- */

function budgetTracker() {
  const cells = {
    A1: 'Monthly Budget',
    ...grid(3, [
      ['Category', 'Planned', 'Actual', 'Left', 'Status'],
      ['Housing', 1200, 1200],
      ['Food', 400, 455],
      ['Transport', 150, 120],
      ['Utilities', 200, 185],
      ['Health', 100, 40],
      ['Entertainment', 100, 140],
      ['Savings', 300, 300],
      ['Total', '=SUM(B4:B10)', '=SUM(C4:C10)', '=B11-C11'],
      [],
      ['Income', 3000],
      ['Money left after spending', '=B13-C11']
    ])
  };
  for (let r = 4; r <= 10; r++) {
    cells[`D${r}`] = `=B${r}-C${r}`;
    cells[`E${r}`] = `=IF(C${r}>B${r},"Over budget","On track")`;
  }
  cells.E11 = '=IF(C11>B11,"Over budget","On track")';

  const formats = {};
  style(formats, 'A1', TITLE);
  style(formats, 'A3:E3', HEADER);
  style(formats, 'B4:D11', MONEY);
  style(formats, 'A11:E11', TOTAL);
  style(formats, 'B13:B14', MONEY);
  style(formats, 'A14:B14', { b: true });
  return sheet('tpl-budget', 'Budget', 16, 6, cells, formats, { 0: 190, 1: 100, 2: 100, 3: 100, 4: 120 });
}

function monthlyExpenses() {
  const cells = {
    A1: 'Monthly Expenses',
    ...grid(3, [
      ['Date', 'Description', 'Category', 'Amount'],
      ['2026-11-01', 'Rent', 'Bills', 900],
      ['2026-11-02', 'Groceries', 'Food', 85.5],
      ['2026-11-04', 'Bus pass', 'Transport', 40],
      ['2026-11-06', 'Electricity', 'Bills', 72.3],
      ['2026-11-08', 'Lunch with friends', 'Food', 24],
      ['2026-11-10', 'Phone plan', 'Bills', 30],
      ['2026-11-12', 'Fuel', 'Transport', 55],
      ['2026-11-15', 'Cinema', 'Other', 18],
      ['2026-11-18', 'Groceries', 'Food', 92.4],
      ['2026-11-21', 'Gift', 'Other', 45],
      [null, null, 'Total', '=SUM(D4:D13)']
    ]),
    F3: 'Category',
    G3: 'Total',
    H3: 'Share'
  };
  ['Bills', 'Food', 'Transport', 'Other'].forEach((name, i) => {
    const r = 4 + i;
    cells[`F${r}`] = name;
    cells[`G${r}`] = `=SUMIF($C$4:$C$13,F${r},$D$4:$D$13)`;
    cells[`H${r}`] = `=IFERROR(G${r}/$D$14,0)`;
  });
  cells.F8 = 'All';
  cells.G8 = '=SUM(G4:G7)';
  cells.H8 = '=SUM(H4:H7)';

  const formats = {};
  style(formats, 'A1', TITLE);
  style(formats, 'A3:D3', HEADER);
  style(formats, 'F3:H3', HEADER);
  style(formats, 'D4:D14', MONEY);
  style(formats, 'C14:D14', TOTAL);
  style(formats, 'G4:G8', MONEY);
  style(formats, 'H4:H8', PERCENT);
  style(formats, 'F8:H8', TOTAL);
  return sheet('tpl-expenses', 'Expenses', 18, 8, cells, formats, { 0: 100, 1: 170, 2: 100, 3: 100, 5: 100, 6: 100, 7: 70 });
}

function attendanceSheet() {
  const days = Array.from({ length: 10 }, (_, i) => `D${i + 1}`);
  const pattern = ['PPPPPPPPPP', 'PPAPPPPPPA', 'PPPPPPAPPP', 'APPPAPPPPP', 'PPPPPPPPAP', 'PPPPPPPPPP', 'PAPPPPPAPP', 'PPPPAPPPPP'];
  const names = ['Ayesha', 'Bilal', 'Chen', 'Dana', 'Eli', 'Fatima', 'George', 'Hina'];
  const rows = [['Student', ...days, 'Present', 'Absent', 'Attendance']];
  names.forEach((name, i) => rows.push([name, ...pattern[i].split('')]));
  const cells = { A1: 'Attendance Sheet', A2: 'Type P for present and A for absent.', ...grid(3, rows) };

  names.forEach((_, i) => {
    const r = 4 + i;
    cells[`L${r}`] = `=COUNTIF(B${r}:K${r},"P")`;
    cells[`M${r}`] = `=COUNTIF(B${r}:K${r},"A")`;
    cells[`N${r}`] = `=IFERROR(L${r}/(L${r}+M${r}),0)`;
  });
  cells.A12 = 'Present each day';
  for (let c = 1; c <= 10; c++) {
    const col = colToName(c);
    cells[`${col}12`] = `=COUNTIF(${col}4:${col}11,"P")`;
  }

  const formats = {};
  style(formats, 'A1', TITLE);
  style(formats, 'A3:N3', HEADER);
  style(formats, 'B3:N12', { align: 'center' });
  style(formats, 'N4:N11', PERCENT);
  style(formats, 'A12:K12', TOTAL);
  return sheet('tpl-attendance', 'Attendance', 14, 14, cells, formats, { 0: 130 });
}

function gradeCalculator() {
  const students = [
    ['Amina', 92, 88, 95],
    ['Brian', 75, 68, 72],
    ['Carla', 58, 64, 61],
    ['Dev', 85, 90, 78],
    ['Elena', 100, 94, 97],
    ['Farid', 45, 52, 40]
  ];
  const cells = {
    A1: 'Grade Calculator',
    A2: 'Change the weights in row 4; scores are out of 100.',
    ...grid(4, [['Weight', 0.3, 0.3, 0.4, '=SUM(B4:D4)']]),
    ...grid(5, [['Student', 'Assignments', 'Midterm', 'Final', 'Weighted score', 'Grade'], ...students]),
    A13: 'Class average',
    E13: '=AVERAGE(E6:E11)',
    A14: 'Highest',
    E14: '=MAX(E6:E11)',
    A15: 'Lowest',
    E15: '=MIN(E6:E11)'
  };
  students.forEach((_, i) => {
    const r = 6 + i;
    cells[`E${r}`] = `=B${r}*$B$4+C${r}*$C$4+D${r}*$D$4`;
    cells[`F${r}`] = `=IF(E${r}>=90,"A",IF(E${r}>=80,"B",IF(E${r}>=70,"C",IF(E${r}>=60,"D","F"))))`;
  });

  const formats = {};
  style(formats, 'A1', TITLE);
  style(formats, 'A4:E4', { i: true });
  style(formats, 'B4:E4', PERCENT);
  style(formats, 'A5:F5', HEADER);
  style(formats, 'E6:E11', { numFmt: 'number', decimals: 1 });
  style(formats, 'F6:F11', { b: true, align: 'center' });
  style(formats, 'A13:F15', { b: true });
  style(formats, 'E13:E15', { numFmt: 'number', decimals: 1 });
  return sheet('tpl-grades', 'Grades', 16, 6, cells, formats, { 0: 130, 1: 110, 2: 90, 3: 90, 4: 120, 5: 70 });
}

function invoice() {
  const items = [
    ['Website design', 1, 1500],
    ['Logo and branding', 1, 450],
    ['Monthly hosting', 12, 25],
    ['Content updates (hours)', 6, 60]
  ];
  const cells = {
    A1: 'INVOICE',
    A3: 'From',
    B3: 'Your Company Name',
    A4: 'Bill to',
    B4: 'Client Name',
    A5: 'Invoice number',
    B5: 'INV-0001',
    A6: 'Date',
    B6: '=TODAY()',
    A7: 'Due date',
    B7: '=B6+30',
    ...grid(9, [['Description', 'Qty', 'Unit price', 'Amount'], ...items]),
    C15: 'Subtotal',
    D15: '=SUM(D10:D13)',
    C16: 'Tax rate',
    D16: 0.1,
    C17: 'Tax',
    D17: '=D15*D16',
    C18: 'Total due',
    D18: '=D15+D17'
  };
  items.forEach((_, i) => {
    const r = 10 + i;
    cells[`D${r}`] = `=B${r}*C${r}`;
  });

  const formats = {};
  style(formats, 'A1', { ...TITLE, size: 24 });
  style(formats, 'A3:A7', { b: true });
  style(formats, 'B6:B7', { numFmt: 'date', align: 'left' });
  style(formats, 'A9:D9', HEADER);
  style(formats, 'C10:D13', MONEY);
  style(formats, 'D15:D18', MONEY);
  style(formats, 'D16', PERCENT);
  style(formats, 'C15:D15', { b: true });
  style(formats, 'C18:D18', { ...TOTAL, size: 14 });
  return sheet('tpl-invoice', 'Invoice', 20, 4, cells, formats, { 0: 220, 1: 160, 2: 110, 3: 120 });
}

function projectTracker() {
  const tasks = [
    ['Plan the project', 'Sam', '2026-11-02', '2026-11-09', 'Done', 1],
    ['Design the screens', 'Priya', '2026-11-10', '2026-11-24', 'Done', 1],
    ['Build the first version', 'Alex', '2026-11-25', '2026-12-18', 'In progress', 0.6],
    ['Test with users', 'Priya', '2026-12-14', '2026-12-28', 'In progress', 0.2],
    ['Fix the problems found', 'Alex', '2026-12-29', '2027-01-08', 'Not started', 0],
    ['Launch', 'Sam', '2027-01-11', '2027-01-15', 'Not started', 0]
  ];
  const cells = {
    A1: 'Project Tracker',
    A2: 'Status: Not started, In progress or Done.',
    ...grid(4, [['Task', 'Owner', 'Start', 'Due', 'Status', 'Complete', 'Days left'], ...tasks]),
    A12: 'Tasks',
    B12: '=COUNTA(A5:A10)',
    A13: 'Done',
    B13: '=COUNTIF(E5:E10,"Done")',
    A14: 'In progress',
    B14: '=COUNTIF(E5:E10,"In progress")',
    A15: 'Not started',
    B15: '=COUNTIF(E5:E10,"Not started")',
    A16: 'Overall progress',
    B16: '=AVERAGE(F5:F10)'
  };
  tasks.forEach((_, i) => {
    const r = 5 + i;
    cells[`G${r}`] = `=IF(E${r}="Done","",D${r}-TODAY())`;
  });

  const formats = {};
  style(formats, 'A1', TITLE);
  style(formats, 'A4:G4', HEADER);
  style(formats, 'F5:F10', PERCENT);
  style(formats, 'B16', { ...PERCENT, b: true });
  style(formats, 'A12:A16', { b: true });
  style(formats, 'E5:G10', { align: 'center' });
  return sheet('tpl-project', 'Project', 18, 7, cells, formats, { 0: 190, 1: 80, 2: 100, 3: 100, 4: 110, 5: 90, 6: 90 });
}

function inventory() {
  const items = [
    ['Notebook A5', 'NB-001', 120, 40, 2.5],
    ['Ballpoint pen (box)', 'PN-010', 35, 50, 6],
    ['Stapler', 'ST-004', 18, 10, 9.75],
    ['Printer paper (ream)', 'PP-100', 8, 20, 5.2],
    ['Whiteboard marker', 'WM-007', 64, 30, 1.4],
    ['Desk lamp', 'DL-020', 5, 5, 22]
  ];
  const cells = {
    A1: 'Inventory',
    A2: 'Status says Reorder when the quantity is at or below the reorder level.',
    ...grid(4, [['Item', 'SKU', 'Quantity', 'Reorder level', 'Unit cost', 'Stock value', 'Status'], ...items]),
    A12: 'Items',
    B12: '=COUNTA(A5:A10)',
    A13: 'Items to reorder',
    B13: '=COUNTIF(G5:G10,"Reorder")',
    A14: 'Total stock value',
    B14: '=SUM(F5:F10)'
  };
  items.forEach((_, i) => {
    const r = 5 + i;
    cells[`F${r}`] = `=C${r}*E${r}`;
    cells[`G${r}`] = `=IF(C${r}<=D${r},"Reorder","OK")`;
  });

  const formats = {};
  style(formats, 'A1', TITLE);
  style(formats, 'A4:G4', HEADER);
  style(formats, 'E5:F10', MONEY);
  style(formats, 'G5:G10', { b: true, align: 'center' });
  style(formats, 'A12:A14', { b: true });
  style(formats, 'B14', { ...MONEY, b: true });
  return sheet('tpl-inventory', 'Inventory', 16, 7, cells, formats, { 0: 190, 1: 90, 2: 90, 3: 110, 4: 90, 5: 110, 6: 90 });
}

function salesReport() {
  const months = [
    ['January', 4200, 3100, 1800],
    ['February', 4650, 2900, 2100],
    ['March', 5100, 3600, 2000],
    ['April', 4900, 3900, 2400],
    ['May', 5600, 4100, 2600],
    ['June', 6100, 4400, 2900]
  ];
  const cells = {
    A1: 'Sales Report',
    ...grid(3, [['Month', 'Product A', 'Product B', 'Product C', 'Total', 'Change'], ...months]),
    A10: 'Total',
    A11: 'Average',
    A12: 'Best month total'
  };
  months.forEach((_, i) => {
    const r = 4 + i;
    cells[`E${r}`] = `=SUM(B${r}:D${r})`;
    if (i > 0) cells[`F${r}`] = `=IFERROR((E${r}-E${r - 1})/E${r - 1},"")`;
  });
  ['B', 'C', 'D', 'E'].forEach((col) => {
    cells[`${col}10`] = `=SUM(${col}4:${col}9)`;
    cells[`${col}11`] = `=AVERAGE(${col}4:${col}9)`;
  });
  cells.E12 = '=MAX(E4:E9)';

  const formats = {};
  style(formats, 'A1', TITLE);
  style(formats, 'A3:F3', HEADER);
  style(formats, 'B4:E12', MONEY);
  style(formats, 'F5:F9', { numFmt: 'percent', decimals: 1 });
  style(formats, 'A10:F10', TOTAL);
  style(formats, 'A11:F12', { b: true });
  return sheet('tpl-sales', 'Sales', 14, 6, cells, formats, { 0: 130, 1: 100, 2: 100, 3: 100, 4: 100, 5: 90 });
}

function blankSpreadsheet() {
  return sheet('tpl-blank-sheet', 'Sheet 1', 20, 8, {}, {}, {});
}

/* ---------------- turning a sheet into a document ---------------- */

const escapeText = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttribute = (text) => escapeText(text).replace(/"/g, '&quot;');

// A plain table of what the sheet shows. It is the preview on the dashboard and what shared or
// printed copies of the document show; the editor itself shows the real spreadsheet.
function previewTable(s) {
  const calc = createCalculator(s);
  let lastRow = 0;
  let lastCol = 0;
  for (const addr of Object.keys(s.cells)) {
    const m = /^([A-Z]+)(\d+)$/.exec(addr);
    lastRow = Math.max(lastRow, Number(m[2]));
    lastCol = Math.max(lastCol, [...m[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0));
  }
  lastRow = Math.max(lastRow, 6);
  lastCol = Math.max(lastCol, 4);

  const rows = [];
  for (let r = 1; r <= lastRow; r++) {
    const tds = [];
    for (let c = 0; c < lastCol; c++) {
      const addr = colToName(c) + r;
      const fmt = s.formats[addr];
      const text = formatDisplay(calc.value(addr), calc.display(addr), fmt);
      const css = ['border:1px solid #d0d7e5', 'padding:3px 6px'];
      if (fmt && fmt.b) css.push('font-weight:bold');
      if (fmt && fmt.bg) css.push(`background-color:${fmt.bg}`);
      if (fmt && fmt.color) css.push(`color:${fmt.color}`);
      if (fmt && fmt.align) css.push(`text-align:${fmt.align}`);
      tds.push(`<td style="${css.join(';')}">${escapeText(text)}</td>`);
    }
    rows.push(`<tr>${tds.join('')}</tr>`);
  }
  return `<table style="border-collapse:collapse;font-size:12px"><tbody>${rows.join('')}</tbody></table>`;
}

export function sheetToDocumentHtml(title, hint, s) {
  const data = escapeAttribute(JSON.stringify(s));
  return (
    `<h1>${escapeText(title)}</h1>` +
    (hint ? `<p>${escapeText(hint)}</p>` : '') +
    `<div class="wo-sheet" contenteditable="false" data-wo-sheet="${data}">${previewTable(s)}</div>` +
    '<p><br></p>'
  );
}

/* ---------------- the list ---------------- */

const make = (id, name, hint, build, featured = false) => {
  const s = build();
  return {
    id,
    name,
    type: 'Spreadsheet',
    featured,
    // the sheet itself, for tests and for anything that needs the data without the HTML
    sheet: s,
    content: sheetToDocumentHtml(name, hint, s)
  };
};

export const spreadsheetTemplates = [
  make('blank-spreadsheet', 'Blank Spreadsheet', '', blankSpreadsheet, true),
  make('budget-tracker', 'Budget Tracker', 'Enter your planned and actual amounts. Totals and status update by themselves.', budgetTracker, true),
  make('monthly-expenses', 'Monthly Expenses', 'List each expense with its category. The summary on the right adds them up.', monthlyExpenses, true),
  make('attendance-sheet', 'Attendance Sheet', 'Mark each day P or A. Percentages are calculated for you.', attendanceSheet, true),
  make('grade-calculator', 'Grade Calculator', 'Enter scores out of 100. Weighted scores and letter grades are calculated.', gradeCalculator, true),
  make('invoice', 'Invoice', 'Replace the sample lines with your own. Totals and tax are calculated.', invoice),
  make('project-tracker', 'Project Tracker', 'Track tasks, owners, dates and progress.', projectTracker),
  make('inventory', 'Inventory', 'Keep quantities and costs. Items to reorder are flagged.', inventory),
  make('sales-report', 'Sales Report', 'Monthly sales by product with totals and month-to-month change.', salesReport)
];
