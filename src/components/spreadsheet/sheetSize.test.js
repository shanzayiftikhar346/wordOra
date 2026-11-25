// Run with:  npm run test:sheetsize
import test from 'node:test';
import assert from 'node:assert/strict';
import { computeResize, cleanSize, sizeToStyle, MIN_WIDTH, MIN_HEIGHT, MAX_SIZE } from './sheetSize.js';

const start = { width: 500, height: 300, offsetX: 0, offsetY: 0 };
const PAGE = 700;
const r = (dir, dx, dy, s = start, page = PAGE) => computeResize(dir, s, dx, dy, page);

test('right edge changes only the width', () => {
  assert.deepEqual(r('e', 100, 55), { width: 600, height: 300, offsetX: 0, offsetY: 0 });
  assert.deepEqual(r('e', -100, 0), { width: 400, height: 300, offsetX: 0, offsetY: 0 });
});

test('left edge moves the left side: the right edge stays put', () => {
  // dragging left (negative) makes it wider, but it cannot pass the page edge (offset 0)
  assert.deepEqual(r('w', -50, 0, { ...start, offsetX: 100 }), { width: 550, height: 300, offsetX: 50, offsetY: 0 });
  assert.deepEqual(r('w', -400, 0, { ...start, offsetX: 100 }), { width: 600, height: 300, offsetX: 0, offsetY: 0 });
  // dragging right makes it narrower; right edge (offsetX + width) stays at 500
  const out = r('w', 120, 0);
  assert.equal(out.offsetX + out.width, 500);
  assert.equal(out.width, 380);
  assert.equal(out.offsetX, 120);
});

test('bottom edge changes only the height', () => {
  assert.deepEqual(r('s', 40, 80), { width: 500, height: 380, offsetX: 0, offsetY: 0 });
  assert.deepEqual(r('s', 0, -50), { width: 500, height: 250, offsetX: 0, offsetY: 0 });
});

test('top edge moves the top: the bottom edge stays put', () => {
  const down = r('n', 0, 60); // dragged down: shorter, more space above
  assert.equal(down.height, 240);
  assert.equal(down.offsetY, 60);
  assert.equal(down.offsetY + down.height, 300);
  // dragged up: taller, but only until the space above is used up
  const up = r('n', 0, -80, { ...start, offsetY: 30 });
  assert.equal(up.offsetY, 0);
  assert.equal(up.height, 330);
});

test('corners change width and height together', () => {
  assert.deepEqual(r('se', 60, 40), { width: 560, height: 340, offsetX: 0, offsetY: 0 });
  assert.deepEqual(r('sw', 50, 40), { width: 450, height: 340, offsetX: 50, offsetY: 0 });
  assert.deepEqual(r('ne', 60, 50), { width: 560, height: 250, offsetX: 0, offsetY: 50 });
  assert.deepEqual(r('nw', 50, 50), { width: 450, height: 250, offsetX: 50, offsetY: 50 });
});

test('minimum size: it cannot become smaller than the minimum, never negative', () => {
  const small = r('se', -10000, -10000);
  assert.equal(small.width, MIN_WIDTH);
  assert.equal(small.height, MIN_HEIGHT);

  const fromLeft = r('w', 10000, 0);
  assert.equal(fromLeft.width, MIN_WIDTH);
  assert.equal(fromLeft.offsetX, 500 - MIN_WIDTH); // the right edge still at 500
  assert.ok(fromLeft.offsetX >= 0);

  const fromTop = r('n', 0, 10000);
  assert.equal(fromTop.height, MIN_HEIGHT);
  assert.equal(fromTop.offsetY, 300 - MIN_HEIGHT);
});

test('it cannot be wider than the page text area', () => {
  assert.equal(r('e', 5000, 0).width, PAGE);
  assert.equal(r('e', 5000, 0, { ...start, offsetX: 100 }).width, PAGE - 100); // right edge at the page edge
  assert.equal(r('se', 5000, 0).width, PAGE);
  // a narrow page (a phone): the minimum still applies
  assert.equal(r('e', 5000, 0, start, 200).width, MIN_WIDTH);
});

test('it cannot be taller than the maximum', () => {
  assert.equal(r('s', 0, 100000).height, MAX_SIZE);
  const up = r('n', 0, -100000);
  assert.ok(up.height <= MAX_SIZE);
  assert.equal(up.offsetY, 0);
});

test('results are whole numbers (fractions come from zoom levels)', () => {
  const out = r('se', 12.6667, 7.3333);
  assert.equal(Number.isInteger(out.width), true);
  assert.equal(Number.isInteger(out.height), true);
  assert.equal(out.width, 513);
});

test('a drag that does not move changes nothing', () => {
  for (const dir of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
    assert.deepEqual(r(dir, 0, 0), start, dir);
  }
});

test('cleanSize keeps good numbers, drops bad ones', () => {
  assert.deepEqual(cleanSize({ width: 480.4, height: 250, offsetX: 20, offsetY: 0 }), { width: 480, height: 250, offsetX: 20, offsetY: 0 });
  assert.deepEqual(cleanSize({}), { width: null, height: null, offsetX: null, offsetY: null });
  assert.deepEqual(cleanSize(null), { width: null, height: null, offsetX: null, offsetY: null });
  assert.deepEqual(cleanSize({ width: '500', height: NaN, offsetX: -5, offsetY: Infinity }), { width: null, height: null, offsetX: 0, offsetY: null });
  assert.equal(cleanSize({ width: 10 }).width, MIN_WIDTH); // too small: raised to the minimum
  assert.equal(cleanSize({ width: 99999 }).width, MAX_SIZE);
});

test('sizeToStyle', () => {
  assert.deepEqual(sizeToStyle(null), { maxWidth: '100%' });
  assert.deepEqual(sizeToStyle({ width: 400, height: 260, offsetX: 30, offsetY: 12 }), {
    width: '400px', height: '260px', marginLeft: '30px', marginTop: '12px', maxWidth: 'calc(100% - 30px)',
  });
});
