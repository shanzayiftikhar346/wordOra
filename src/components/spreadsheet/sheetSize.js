// sheetSize.js
// The size and position of a spreadsheet inside the document page, as set by dragging its
// edges and corners. Pure functions (no React, no DOM), tested with `npm run test:sheetsize`.
//
// A size is { width, height, offsetX, offsetY }, all in unscaled page pixels:
//   width, height   the box. null = automatic (full width / as tall as its rows)
//   offsetX         space between the left edge of the page text area and the box
//   offsetY         extra space above the box
// The offsets are what lets the LEFT and TOP edges follow the mouse: the opposite edge stays
// where it is, so only that side moves.

export const MIN_WIDTH = 260;
export const MIN_HEIGHT = 200;
export const MAX_SIZE = 4000;

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const whole = (n) => Math.round(n);

// Keeps only sensible numbers. Used when a sheet is opened from a saved document.
export function cleanSize(value) {
  const v = value && typeof value === 'object' ? value : {};
  const dim = (n, lo, hi) => (typeof n === 'number' && Number.isFinite(n) ? whole(clamp(n, lo, hi)) : null);
  return {
    width: dim(v.width, MIN_WIDTH, MAX_SIZE),
    height: dim(v.height, MIN_HEIGHT, MAX_SIZE),
    offsetX: dim(v.offsetX, 0, MAX_SIZE),
    offsetY: dim(v.offsetY, 0, MAX_SIZE),
  };
}

// New size while dragging.
//   dir          'n' 's' 'e' 'w' 'ne' 'nw' 'se' 'sw'  (the handle that is dragged)
//   start        { width, height, offsetX, offsetY } when the drag began (real, measured size)
//   dx, dy       how far the pointer moved, already converted to unscaled page pixels
//   parentWidth  width of the page text area: the box can never be wider than this
export function computeResize(dir, start, dx, dy, parentWidth) {
  const limit = Math.max(parentWidth, MIN_WIDTH);
  let { width, height, offsetX, offsetY } = {
    width: start.width,
    height: start.height,
    offsetX: start.offsetX || 0,
    offsetY: start.offsetY || 0,
  };

  if (dir.includes('e')) {
    width = clamp(start.width + dx, MIN_WIDTH, Math.max(limit - offsetX, MIN_WIDTH));
  }
  if (dir.includes('w')) {
    const right = offsetX + start.width; // this edge stays where it is
    const next = clamp(offsetX + dx, Math.max(0, right - limit), right - MIN_WIDTH);
    offsetX = Math.max(next, 0);
    width = right - offsetX;
  }
  if (dir.includes('s')) {
    height = clamp(start.height + dy, MIN_HEIGHT, MAX_SIZE);
  }
  if (dir.includes('n')) {
    const bottom = offsetY + start.height;
    const next = clamp(offsetY + dy, Math.max(0, bottom - MAX_SIZE), bottom - MIN_HEIGHT);
    offsetY = Math.max(next, 0);
    height = bottom - offsetY;
  }

  return { width: whole(width), height: whole(height), offsetX: whole(offsetX), offsetY: whole(offsetY) };
}

// The inline style of the box for a size (null parts are left to the stylesheet)
export function sizeToStyle(size) {
  const s = size || {};
  const style = {};
  if (s.width) style.width = s.width + 'px';
  if (s.height) style.height = s.height + 'px';
  if (s.offsetX) style.marginLeft = s.offsetX + 'px';
  if (s.offsetY) style.marginTop = s.offsetY + 'px';
  // on a narrow screen the box shrinks instead of running off the page
  style.maxWidth = s.offsetX ? `calc(100% - ${s.offsetX}px)` : '100%';
  return style;
}
