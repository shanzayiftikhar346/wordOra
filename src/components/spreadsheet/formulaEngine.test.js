// Run with:  npm run test:formulas
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCalculator, SUPPORTED_FUNCTIONS, parseFormula } from './formulaEngine.js';

// Builds a sheet from { A1: '10', B1: '=A1*2' } and returns a function that gives the shown text of a cell
function sheetOf(cells, rows = 50, cols = 26) {
  const sheet = { rows, cols, cells };
  const calc = createCalculator(sheet, { now: () => new Date(2026, 10, 24, 13, 30, 15) });
  const show = (addr) => calc.display(addr);
  show.value = (addr) => calc.value(addr);
  return show;
}

// Shortcut: result of one formula placed in Z50
const f = (formula, cells = {}) => sheetOf({ ...cells, Z50: formula }, 60, 26)('Z50');

test('arithmetic and precedence', () => {
  assert.equal(f('=1+2*3'), '7');
  assert.equal(f('=(1+2)*3'), '9');
  assert.equal(f('=2^3^2'), '512'); // right to left, like Excel
  assert.equal(f('=-2^2'), '4'); // unary minus binds tighter than ^, like Excel
  assert.equal(f('=10/4'), '2.5');
  assert.equal(f('=50%'), '0.5');
  assert.equal(f('=10-2-3'), '5');
  assert.equal(f('  =1+1'), '2'); // leading spaces before "="
});

test('division by zero and bad input give clear errors', () => {
  assert.equal(f('=1/0'), '#DIV/0!');
  assert.equal(f('=1+'), '#ERR!');
  assert.equal(f('=(1+2'), '#ERR!');
  assert.equal(f('=1 2'), '#ERR!');
  assert.equal(f('='), '#ERR!');
  assert.equal(f('=FOO(1)'), '#NAME?');
  assert.equal(f('=notafunction'), '#NAME?');
  assert.equal(f('="a"+1'), '#VALUE!');
  assert.equal(f('=SQRT(-1)'), '#NUM!');
});

test('formulas are never executed as JavaScript', () => {
  assert.equal(f('=constructor("return 1")'), '#NAME?');
  assert.equal(f('=constructor("return 1")()'), '#ERR!');
  assert.equal(f('=process.exit(1)'), '#NAME?');
  assert.equal(f('=alert(1)'), '#NAME?');
  assert.equal(f('=1;2'), '#ERR!');
});

test('cell references, absolute and mixed references', () => {
  const cells = { A1: '10', A2: '20', B1: '=A1+A2', B2: '=$A$1*2', B3: '=$A1+A$2', B4: '=A1+A99' };
  const show = sheetOf(cells);
  assert.equal(show('B1'), '30');
  assert.equal(show('B2'), '20');
  assert.equal(show('B3'), '30');
  assert.equal(show('B4'), '10'); // an empty cell counts as 0
});

test('text in arithmetic is a #VALUE! error, numbers typed as text are numbers', () => {
  const show = sheetOf({ A1: 'hello', A2: '5', B1: '=A1+1', B2: '=A2+1' });
  assert.equal(show('B1'), '#VALUE!');
  assert.equal(show('B2'), '6');
});

test('the existing functions: SUM AVERAGE MIN MAX COUNT ABS ROUND', () => {
  const cells = { A1: '1', A2: '2', A3: '3', A4: 'text', A5: '' };
  assert.equal(f('=SUM(A1:A5)', cells), '6');
  assert.equal(f('=SUM(A1,A2,10)', cells), '13');
  assert.equal(f('=AVERAGE(A1:A3)', cells), '2');
  assert.equal(f('=AVERAGE(A5:A5)', cells), '#DIV/0!');
  assert.equal(f('=MIN(A1:A3)', cells), '1');
  assert.equal(f('=MAX(A1:A3)', cells), '3');
  assert.equal(f('=MAX(A5:A5)', cells), '0');
  assert.equal(f('=COUNT(A1:A5)', cells), '3');
  assert.equal(f('=ABS(-4.5)', cells), '4.5');
  assert.equal(f('=ROUND(2.567,2)', cells), '2.57');
  assert.equal(f('=ROUND(2.5)', cells), '3');
  assert.equal(f('=ROUND(-2.5)', cells), '-3'); // away from zero
  assert.equal(f('=ROUND(1234,-2)', cells), '1200');
});

test('COUNTA ROUNDUP ROUNDDOWN INT MOD POWER SQRT', () => {
  const cells = { A1: '1', A2: 'x', A3: '', A4: '=A1' };
  assert.equal(f('=COUNTA(A1:A4)', cells), '3');
  assert.equal(f('=ROUNDUP(2.121,2)', cells), '2.13');
  assert.equal(f('=ROUNDUP(-2.121,2)', cells), '-2.13');
  assert.equal(f('=ROUNDDOWN(2.999,2)', cells), '2.99');
  assert.equal(f('=ROUNDDOWN(-2.999,2)', cells), '-2.99');
  assert.equal(f('=ROUNDUP(5,0)'), '5');
  assert.equal(f('=INT(-1.5)'), '-2');
  assert.equal(f('=INT(7.9)'), '7');
  assert.equal(f('=MOD(10,3)'), '1');
  assert.equal(f('=MOD(-1,3)'), '2');
  assert.equal(f('=MOD(5,0)'), '#DIV/0!');
  assert.equal(f('=POWER(2,10)'), '1024');
  assert.equal(f('=SQRT(144)'), '12');
});

test('logical functions IF AND OR NOT IFERROR', () => {
  const cells = { A1: '5', A2: '10' };
  assert.equal(f('=IF(A1>3,"big","small")', cells), 'big');
  assert.equal(f('=IF(A1>30,"big","small")', cells), 'small');
  assert.equal(f('=IF(A1>30,"big")', cells), 'FALSE');
  assert.equal(f('=IF(A1,"yes","no")', cells), 'yes'); // a cell reference as the test
  assert.equal(f('=IF(1,1/0,2)'), '#DIV/0!');
  assert.equal(f('=IF(0,1/0,2)'), '2'); // the unused branch is not calculated
  assert.equal(f('=AND(A1>1,A2>1)', cells), 'TRUE');
  assert.equal(f('=AND(A1>1,A2>100)', cells), 'FALSE');
  assert.equal(f('=OR(A1>100,A2>1)', cells), 'TRUE');
  assert.equal(f('=OR(A1>100,A2>100)', cells), 'FALSE');
  assert.equal(f('=NOT(A1>100)', cells), 'TRUE');
  assert.equal(f('=NOT(TRUE)'), 'FALSE');
  assert.equal(f('=IFERROR(1/0,"oops")'), 'oops');
  assert.equal(f('=IFERROR(10/2,"oops")'), '5');
  assert.equal(f('=IFERROR(A1/0,0)', cells), '0');
  assert.equal(f('=IFERROR(Q1,"x")', { Q1: '=1/0' }), 'x'); // an error in a referenced cell
  assert.equal(f('=IF(A1>3,IF(A2>5,"both","one"),"none")', cells), 'both'); // nested
});

test('comparisons', () => {
  assert.equal(f('=1=1'), 'TRUE');
  assert.equal(f('=1<>1'), 'FALSE');
  assert.equal(f('=2>=2'), 'TRUE');
  assert.equal(f('="a"="A"'), 'TRUE'); // case does not matter
  assert.equal(f('="apple"<"banana"'), 'TRUE');
  assert.equal(f('=A1=0'), 'TRUE'); // empty cell equals 0
  assert.equal(f('=A1=""'), 'TRUE'); // and equals empty text
});

test('COUNTIF SUMIF AVERAGEIF', () => {
  const cells = {
    A1: 'apple', A2: 'banana', A3: 'apple', A4: 'cherry', A5: 'Apple pie',
    B1: '10', B2: '20', B3: '30', B4: '40', B5: '50'
  };
  assert.equal(f('=COUNTIF(A1:A5,"apple")', cells), '2'); // not case sensitive
  assert.equal(f('=COUNTIF(A1:A5,"apple*")', cells), '3'); // wildcard
  assert.equal(f('=COUNTIF(A1:A5,"<>apple")', cells), '3');
  assert.equal(f('=COUNTIF(B1:B5,">25")', cells), '3');
  assert.equal(f('=COUNTIF(B1:B5,">=30")', cells), '3');
  assert.equal(f('=COUNTIF(B1:B5,20)', cells), '1');
  assert.equal(f('=COUNTIF(B1,">5")', cells), '1'); // one cell
  assert.equal(f('=SUMIF(A1:A5,"apple",B1:B5)', cells), '40');
  assert.equal(f('=SUMIF(B1:B5,">25")', cells), '120'); // sums the tested cells themselves
  assert.equal(f('=AVERAGEIF(A1:A5,"apple",B1:B5)', cells), '20');
  assert.equal(f('=AVERAGEIF(A1:A5,"nothing",B1:B5)', cells), '#DIV/0!');
  assert.equal(f('=SUMIF(A1,"x")', { A1: 'x' }), '0');
});

test('text functions', () => {
  const cells = { A1: 'Hello', A2: 'world', A3: '  too   many   spaces  ', A4: 'mARY ann-o\'neil' };
  assert.equal(f('=CONCAT(A1," ",A2)', cells), 'Hello world');
  assert.equal(f('=CONCAT(A1:A2)', cells), 'Helloworld');
  assert.equal(f('=CONCATENATE(A1,"-",A2,"-",5)', cells), 'Hello-world-5');
  assert.equal(f('=CONCATENATE(A1:A2)', cells), '#VALUE!');
  assert.equal(f('=A1&" "&A2', cells), 'Hello world');
  assert.equal(f('=LEFT(A1,2)', cells), 'He');
  assert.equal(f('=LEFT(A1)', cells), 'H');
  assert.equal(f('=RIGHT(A1,3)', cells), 'llo');
  assert.equal(f('=RIGHT(A1,0)', cells), '');
  assert.equal(f('=MID(A1,2,3)', cells), 'ell');
  assert.equal(f('=MID(A1,4,100)', cells), 'lo');
  assert.equal(f('=MID(A1,0,2)', cells), '#VALUE!');
  assert.equal(f('=LEN(A1)', cells), '5');
  assert.equal(f('=TRIM(A3)', cells), 'too many spaces');
  assert.equal(f('=UPPER(A1)', cells), 'HELLO');
  assert.equal(f('=LOWER(A1)', cells), 'hello');
  assert.equal(f('=PROPER(A4)', cells), 'Mary Ann-O\'Neil');
  assert.equal(f('=LEN(123)'), '3');
  assert.equal(f('="say ""hi"""'), 'say "hi"');
});

test('date functions', () => {
  assert.equal(f('=TODAY()'), '2026-11-24');
  assert.equal(f('=YEAR(TODAY())'), '2026');
  assert.equal(f('=MONTH(TODAY())'), '11');
  assert.equal(f('=DAY(TODAY())'), '24');
  assert.equal(f('=DATE(2026,2,28)'), '2026-02-28');
  assert.equal(f('=DATE(2000,1,1)+0'), '36526'); // same serial number Excel uses for 2000-01-01
  assert.equal(f('=DATE(2026,2,28)+1'), '46082'); // arithmetic gives the serial number
  assert.equal(f('=DATE(2026,13,1)'), '2027-01-01'); // month overflow rolls over
  assert.equal(f('=DAY(DATE(2024,2,29))'), '29');
  assert.equal(f('=YEAR(A1)', { A1: '2031-07-04' }), '2031'); // text date
  assert.equal(f('=MONTH(A1)', { A1: '2031-07-04' }), '7');
  assert.equal(f('=DATE(2026,11,25)-TODAY()'), '1');
  assert.equal(f('=NOW()-TODAY()>0.5'), 'TRUE'); // 13:30 is past noon
});

test('nested functions', () => {
  const cells = { A1: '4', A2: '9', A3: '16' };
  assert.equal(f('=SUM(SQRT(A1),SQRT(A2),SQRT(A3))', cells), '9');
  assert.equal(f('=ROUND(AVERAGE(A1:A3)/3,1)', cells), '3.2');
  assert.equal(f('=IF(SUM(A1:A3)>20,UPPER("big"),LOWER("SMALL"))', cells), 'BIG');
  assert.equal(f('=MAX(MIN(A1,A2),SQRT(A3))', cells), '4');
});

test('wrong number of arguments is an error', () => {
  assert.equal(f('=ABS()'), '#VALUE!');
  assert.equal(f('=ABS(1,2)'), '#VALUE!');
  assert.equal(f('=IF(1)'), '#VALUE!');
  assert.equal(f('=MOD(1)'), '#VALUE!');
  assert.equal(f('=ABS(A1:A3)', { A1: '1' }), '#VALUE!');
});

test('recalculation: A3 = SUM(A1:A2) follows changes to A1', () => {
  const cells = { A1: '10', A2: '20', A3: '=SUM(A1:A2)', A4: '=A3*2' };
  const sheet = { rows: 10, cols: 5, cells };

  let calc = createCalculator(sheet);
  assert.equal(calc.display('A3'), '30');
  assert.equal(calc.display('A4'), '60');

  cells.A1 = '50'; // the sheet changed: a new calculator (the app creates one per change)
  calc = createCalculator(sheet);
  assert.equal(calc.display('A3'), '70');
  assert.equal(calc.display('A4'), '140');

  calc.clear();
  cells.A2 = '';
  assert.equal(calc.display('A3'), '50');
});

test('each cell is worked out only once per calculator', () => {
  // a long chain: A1 = 1, A2 = A1+1, ... A200 = A199+1. Without remembering results
  // each cell is worked out many times; with it the chain is instant.
  const cells = { A1: '1' };
  for (let r = 2; r <= 200; r++) cells['A' + r] = `=A${r - 1}+1`;
  const calc = createCalculator({ rows: 200, cols: 1, cells });
  const start = Date.now();
  assert.equal(calc.display('A200'), '200');
  assert.ok(Date.now() - start < 500);
});

test('circular references are detected, not looped forever', () => {
  const show = sheetOf({ A1: '=B1', B1: '=A1', C1: '=C1+1', D1: '=A1+1', E1: '=5' });
  assert.equal(show('A1'), '#CYCLE!');
  assert.equal(show('B1'), '#CYCLE!');
  assert.equal(show('C1'), '#CYCLE!'); // a cell that refers to itself
  assert.equal(show('D1'), '#CYCLE!'); // depends on a cycle
  assert.equal(show('E1'), '5'); // unrelated cells are fine
  // order of asking does not change the answers
  const show2 = sheetOf({ A1: '=B1', B1: '=A1', D1: '=A1+1' });
  assert.equal(show2('D1'), '#CYCLE!');
  assert.equal(show2('B1'), '#CYCLE!');
  // IFERROR can catch it
  assert.equal(sheetOf({ A1: '=IFERROR(A1,"loop")' })('A1'), 'loop');
});

test('errors travel through references', () => {
  const show = sheetOf({ A1: '=1/0', B1: '=A1+1', C1: '=SUM(A1:A2)', D1: '=SUM(B1:B1)' });
  assert.equal(show('B1'), '#DIV/0!');
  assert.equal(show('C1'), '#DIV/0!');
  assert.equal(show('D1'), '#DIV/0!');
});

test('ranges are cut to the size of the sheet', () => {
  const show = sheetOf({ A1: '1', A2: '2', B1: '=SUM(A1:A9999)' }, 5, 5);
  assert.equal(show('B1'), '3');
});

test('range written backwards and a lone range', () => {
  const cells = { A1: '1', A2: '2', A3: '3' };
  assert.equal(f('=SUM(A3:A1)', cells), '6');
  assert.equal(f('=A1:A3', cells), '#VALUE!');
});

test('booleans display as TRUE / FALSE', () => {
  assert.equal(f('=TRUE'), 'TRUE');
  assert.equal(f('=NOT(TRUE)'), 'FALSE');
  assert.equal(f('=TRUE+1'), '2');
});

test('large sheet: 10,000 cells of formulas calculate quickly', () => {
  const cells = {};
  for (let r = 1; r <= 200; r++) {
    for (let c = 0; c < 50; c++) {
      const col = c < 26 ? String.fromCharCode(65 + c) : 'A' + String.fromCharCode(65 + c - 26);
      cells[col + r] = c === 0 ? String(r) : `=${c < 26 ? String.fromCharCode(64 + c) : 'A' + String.fromCharCode(64 + c - 26 || 90)}${r}+1`;
    }
  }
  const calc = createCalculator({ rows: 200, cols: 52, cells });
  const start = Date.now();
  let checked = 0;
  for (let r = 1; r <= 200; r++) {
    for (let c = 0; c < 50; c++) {
      const col = c < 26 ? String.fromCharCode(65 + c) : 'A' + String.fromCharCode(65 + c - 26);
      calc.display(col + r);
      checked++;
    }
  }
  assert.equal(checked, 10000);
  assert.ok(Date.now() - start < 2000, 'took ' + (Date.now() - start) + ' ms');
});

test('every function the product promises is supported', () => {
  const promised = [
    'SUM', 'AVERAGE', 'MIN', 'MAX', 'COUNT', 'COUNTA', 'ABS', 'ROUND', 'ROUNDUP', 'ROUNDDOWN', 'INT', 'MOD', 'POWER', 'SQRT',
    'IF', 'AND', 'OR', 'NOT', 'IFERROR', 'COUNTIF', 'SUMIF', 'AVERAGEIF',
    'CONCAT', 'CONCATENATE', 'LEFT', 'RIGHT', 'MID', 'LEN', 'TRIM', 'UPPER', 'LOWER', 'PROPER',
    'TODAY', 'NOW', 'DATE', 'YEAR', 'MONTH', 'DAY'
  ];
  for (const name of promised) assert.ok(SUPPORTED_FUNCTIONS.includes(name), name + ' missing');
  assert.doesNotThrow(() => parseFormula('SUM(A1:B2)'));
});

test('a date typed as text works in arithmetic', () => {
  assert.equal(f('=A1-A2', { A1: '2026-03-01', A2: '2026-02-01' }), '28');
  assert.equal(f('=A1+1', { A1: '2026-02-28' }), '46082');
  assert.equal(f('=A1-A2', { A1: '2026-13-45x', A2: '2026-02-01' }), '#VALUE!'); // not a date: still an error
  assert.equal(f('=A1+1', { A1: 'hello' }), '#VALUE!');
});

test('criteria can be a cell reference: SUMIF(range, F1, sums)', () => {
  const cells = { A1: 'x', A2: 'y', A3: 'x', B1: '1', B2: '2', B3: '4', F1: 'x', F2: '>1' };
  assert.equal(f('=SUMIF(A1:A3,F1,B1:B3)', cells), '5');
  assert.equal(f('=COUNTIF(A1:A3,F1)', cells), '2');
  assert.equal(f('=AVERAGEIF(A1:A3,F1,B1:B3)', cells), '2.5');
  assert.equal(f('=COUNTIF(B1:B3,F2)', cells), '2'); // the criteria text can hold an operator
  assert.equal(f('=COUNTIF(A1:A3,F1:F2)', cells), '#VALUE!'); // but not a group of cells
});
