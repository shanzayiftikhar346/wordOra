// objectTools.js — Word-like handling of pictures, tables and spreadsheets inside the page,
// plus Ctrl+click on links. Called once per editor from setupTabFeatures().
//
//   * click a picture / table / spreadsheet  -> a selection frame with resize handles
//   * pictures: 8 handles (aspect ratio is always kept), drag to move, wrap options
//   * tables: drag the column / row borders, right / bottom / corner handle for the whole table,
//             grip above the table to move it
//   * spreadsheets: right / bottom / corner handles, grip above the sheet to move it
//   * Ctrl+click a link opens it, a plain click only places the cursor
//
// Sizes are saved with the document: picture -> width / data-wrap attribute (WoImage.js),
// table -> cell width / height styles (tableFormats.js), spreadsheet -> width / height in the
// sheet data (CellReferenceManager.js).
import Quill from 'quill';
import manager from '../spreadsheet/CellReferenceManager';
import { contentWidth } from '../../utils/imageUtils';

const MIN_IMG = 24;
const MIN_COL = 30;
const MIN_ROW = 20;
const EDGE = 5; // px around a table border that counts as "on the border"
const DIRS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const BLOCK_DIRS = ['e', 'se', 's'];

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/* ---------------- links ---------------- */

// Only these address types are ever opened. javascript:, data:, vbscript: ... are refused.
export function safeUrl(raw) {
  const url = String(raw || '').trim();
  if (!url) return null;
  if (url.startsWith('#')) return url;
  try {
    const parsed = new URL(url, window.location.href);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol) ? parsed.href : null;
  } catch {
    return null;
  }
}

function openLink(quill, href) {
  const url = safeUrl(href);
  if (!url) return false;

  if (url.startsWith('#')) {
    // internal link: go to the bookmark with that name
    const name = decodeURIComponent(url.slice(1));
    const target = Array.from(quill.root.querySelectorAll('.wo-bookmark')).find((n) => n.dataset.name === name);
    if (target) target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return Boolean(target);
  }

  if (url.startsWith('mailto:') || url.startsWith('tel:')) {
    window.location.href = url;
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  return true;
}

/* ---------------- setup ---------------- */

export function setupObjectTools(quill) {
  if (!quill || quill.__woObjects) return;
  quill.__woObjects = true;

  const Delta = Quill.import('delta');
  const root = quill.root;
  const page = root.closest('.document-page');
  if (!page) return;

  /* ===== link tooltip + Ctrl+click ===== */

  const tip = document.createElement('div');
  tip.className = 'wo-linktip';
  document.body.appendChild(tip);

  const hideTip = () => { tip.style.display = 'none'; };

  root.addEventListener('mouseover', (e) => {
    const a = e.target.closest && e.target.closest('a');
    if (!a || !root.contains(a)) return;
    const url = safeUrl(a.getAttribute('href'));
    tip.textContent = url
      ? `${a.getAttribute('href')}  —  Ctrl+Click to follow link`
      : 'This link address is not allowed';
    const r = a.getBoundingClientRect();
    tip.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - 320))}px`;
    tip.style.top = `${r.bottom + 6}px`;
    tip.style.display = 'block';
  });
  root.addEventListener('mouseout', (e) => {
    if (e.target.closest && e.target.closest('a')) hideTip();
  });
  root.addEventListener('mousedown', hideTip);

  root.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a');
    if (!a || !root.contains(a)) return;
    e.preventDefault(); // a normal click never navigates away from the document
    if (e.ctrlKey || e.metaKey) {
      hideTip();
      openLink(quill, a.getAttribute('href'));
    }
  });

  /* ===== selection overlay ===== */

  const overlay = document.createElement('div');
  overlay.className = 'wo-objsel';
  overlay.style.display = 'none';
  const handles = {};
  DIRS.forEach((dir) => {
    const h = document.createElement('div');
    h.className = `wo-objh wo-objh-${dir}`;
    h.dataset.dir = dir;
    overlay.appendChild(h);
    handles[dir] = h;
  });
  const grip = document.createElement('div');
  grip.className = 'wo-objgrip';
  grip.title = 'Drag to move';
  grip.textContent = '✥';
  overlay.appendChild(grip);
  const bar = document.createElement('div');
  bar.className = 'wo-objbar';
  overlay.appendChild(bar);
  const dropLine = document.createElement('div');
  dropLine.className = 'wo-dropline';
  dropLine.style.display = 'none';
  page.appendChild(overlay);
  page.appendChild(dropLine);

  let sel = null; // { type: 'image' | 'table' | 'sheet', el }
  let drag = null;
  let frame = 0;
  let lastSig = '';

  const scale = () => (page.offsetWidth ? page.getBoundingClientRect().width / page.offsetWidth : 1) || 1;

  // rect of an element in page (un-zoomed) coordinates
  const pageRect = (el) => {
    const s = scale();
    const pr = page.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { left: (r.left - pr.left) / s, top: (r.top - pr.top) / s, width: r.width / s, height: r.height / s, s };
  };

  const positionOverlay = () => {
    if (!sel) return;
    if (!sel.el.isConnected) { deselect(); return; }
    const r = pageRect(sel.frame || sel.el);
    const sig = [r.left, r.top, r.width, r.height, r.s, sel.type].map((n) => (typeof n === 'number' ? Math.round(n * 10) : n)).join(',');
    if (sig === lastSig) return;
    lastSig = sig;
    overlay.style.left = `${r.left}px`;
    overlay.style.top = `${r.top}px`;
    overlay.style.width = `${r.width}px`;
    overlay.style.height = `${r.height}px`;
    overlay.style.setProperty('--inv', String(1 / r.s));
    overlay.classList.toggle('bar-below', r.top < 44); // no room above: put the options below
  };

  const loop = () => {
    positionOverlay();
    frame = sel ? requestAnimationFrame(loop) : 0;
  };

  const indexOf = (el) => {
    const blot = Quill.find(el);
    return blot ? blot.offset(quill.scroll) : -1;
  };

  const select = (type, el) => {
    if (sel && sel.el === el) return;
    // the frame of a spreadsheet hugs its box (the block itself spans the whole page width)
    sel = { type, el, frame: type === 'sheet' ? el.querySelector('.wo-sheet-box') : null };
    lastSig = '';

    const dirs = type === 'image' ? DIRS : BLOCK_DIRS;
    DIRS.forEach((d) => { handles[d].style.display = dirs.includes(d) ? '' : 'none'; });
    grip.style.display = type === 'image' ? 'none' : '';
    overlay.dataset.type = type;
    buildBar();
    overlay.style.display = 'block';
    if (!frame) frame = requestAnimationFrame(loop);
  };

  function deselect() {
    sel = null;
    overlay.style.display = 'none';
    dropLine.style.display = 'none';
  }

  // wrap options for a selected picture
  function buildBar() {
    bar.innerHTML = '';
    bar.style.display = sel && sel.type === 'image' ? 'flex' : 'none';
    if (!sel || sel.type !== 'image') return;

    const current = sel.el.getAttribute('data-wrap') || '';
    [['', 'In line', 'Inline with text'], ['left', 'Left', 'Picture on the left, text wraps on the right'],
      ['right', 'Right', 'Picture on the right, text wraps on the left'], ['center', 'Center', 'Centered on its own line']]
      .forEach(([value, label, title]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.title = title;
        if (value === current) b.className = 'on';
        b.addEventListener('mousedown', (e) => e.preventDefault());
        b.addEventListener('click', () => {
          const blot = Quill.find(sel.el);
          if (!blot) return;
          blot.format('data-wrap', value || false);
          quill.update('user');
          buildBar();
        });
        bar.appendChild(b);
      });
  }

  // tell the editor (autosave, pagination) that something changed that is not a normal edit
  const announce = () => {
    quill.emitter.emit('text-change', new Delta(), quill.getContents(), 'user');
  };

  /* ===== clicking ===== */

  root.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const t = e.target;

    // table borders: start a column / row drag
    const edge = tableEdgeAt(e);
    if (edge) {
      e.preventDefault();
      select('table', edge.table);
      startTableDrag(edge, e);
      return;
    }

    const img = t.closest && t.closest('img');
    if (img && root.contains(img)) {
      e.preventDefault(); // no browser drag-and-drop ghost: we move pictures ourselves
      quill.focus();
      const i = indexOf(img);
      if (i >= 0) quill.setSelection(i, 1, 'silent');
      select('image', img);
      startPotentialMove(e, { kind: 'image', el: img });
      return;
    }

    const sheet = t.closest && t.closest('.wo-sheet');
    if (sheet && root.contains(sheet)) { select('sheet', sheet); return; }

    const table = t.closest && t.closest('table');
    if (table && root.contains(table)) { select('table', table); return; }

    deselect();
  }, true);

  // Esc and typing keys leave the selection frame
  document.addEventListener('keydown', (e) => {
    if (sel && e.key === 'Escape') deselect();
  });
  quill.on('selection-change', (range) => {
    if (!range || !sel) return;
    if (sel.type === 'image') {
      const i = indexOf(sel.el);
      if (!(range.index === i && range.length === 1)) deselect();
    }
  });
  quill.on('text-change', () => {
    syncTables();
    normalizeImages();
    positionOverlay();
  });

  /* ===== handles: resize ===== */

  overlay.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || !sel) return;

    const h = e.target.closest('.wo-objh');
    if (h) {
      e.preventDefault();
      e.stopPropagation();
      startResize(h.dataset.dir, e);
      return;
    }
    if (e.target === grip) {
      e.preventDefault();
      e.stopPropagation();
      startPotentialMove(e, { kind: sel.type, el: sel.el }, true);
    }
  });

  const startResize = (dir, e) => {
    const r = pageRect(sel.frame || sel.el);
    drag = {
      mode: 'resize', type: sel.type, el: sel.el, dir,
      x: e.clientX, y: e.clientY, w: r.width, h: r.height, s: r.s,
      max: contentWidth(quill)
    };

    if (sel.type === 'table') {
      ensureTableWidths(sel.el);
      drag.cols = columnWidths(sel.el);
      drag.rows = rowHeights(sel.el);
    }
    if (sel.type === 'sheet') {
      const box = sel.el.querySelector('.wo-sheet-box');
      const scroll = sel.el.querySelector('.wo-sheet-scroll');
      drag.box = box;
      drag.scroll = scroll;
      drag.chrome = box && scroll ? box.offsetHeight - scroll.offsetHeight : 90;
      drag.w = box ? box.offsetWidth : r.width;
      drag.h = box ? box.offsetHeight : r.height;
    }
    startDragListeners();
  };

  const applyResize = (e) => {
    const dx = (e.clientX - drag.x) / drag.s;
    const dy = (e.clientY - drag.y) / drag.s;
    const hasE = drag.dir.includes('e');
    const hasW = drag.dir.includes('w');
    const hasS = drag.dir.includes('s');
    const hasN = drag.dir.includes('n');

    if (drag.type === 'image') {
      const aspect = drag.w / drag.h;
      let w = drag.w;
      if (hasE) w = drag.w + dx;
      else if (hasW) w = drag.w - dx;
      else if (hasS) w = (drag.h + dy) * aspect;
      else if (hasN) w = (drag.h - dy) * aspect;
      w = Math.round(clamp(w, MIN_IMG, drag.max));
      drag.result = w;
      drag.el.style.width = `${w}px`; // live preview; written to the saved attribute on release
      return;
    }

    if (drag.type === 'sheet') {
      const aspect = drag.w / drag.h;
      let w = hasE ? drag.w + dx : drag.w;
      let h = hasS ? drag.h + dy : drag.h;
      if (hasE && hasS) h = w / aspect; // corner: keep the proportions
      w = Math.round(clamp(w, 220, drag.max));
      h = Math.round(clamp(h, 120, 900));
      drag.result = { w, h };
      if (drag.box) drag.box.style.width = `${w}px`;
      if (drag.scroll) drag.scroll.style.maxHeight = `${Math.max(60, h - drag.chrome)}px`;
      return;
    }

    if (drag.type === 'table') {
      const total = drag.cols.reduce((a, b) => a + b, 0);
      const newTotal = hasE ? clamp(total + dx, MIN_COL * drag.cols.length, drag.max) : total;
      const f = newTotal / total;
      const cols = drag.cols.map((c) => Math.max(MIN_COL, Math.round(c * f)));
      const rowsTotal = drag.rows.reduce((a, b) => a + b, 0);
      const g = hasS ? clamp(rowsTotal + dy, MIN_ROW * drag.rows.length, 4000) / rowsTotal : 1;
      const rows = drag.rows.map((r) => Math.max(MIN_ROW, Math.round(r * g)));
      drag.result = { cols, rows };
      setTableSizes(drag.el, hasE ? cols : null, hasS ? rows : null, true);
    }
  };

  const finishResize = () => {
    if (drag.type === 'image') {
      const el = drag.el;
      el.style.removeProperty('width');
      if (!el.getAttribute('style')) el.removeAttribute('style');
      if (drag.result) {
        const blot = Quill.find(el);
        if (blot) blot.format('width', String(drag.result));
        quill.update('user');
      }
    } else if (drag.type === 'sheet' && drag.result) {
      if (drag.box) drag.box.style.removeProperty('width');
      if (drag.scroll) drag.scroll.style.removeProperty('max-height');
      const id = drag.el.dataset.sheetId;
      manager.setBox(id, drag.result.w, drag.result.h);
    } else if (drag.type === 'table' && drag.result) {
      announce();
    }
  };

  /* ===== table: column / row borders ===== */

  function tableEdgeAt(e) {
    const cell = e.target.closest && e.target.closest('td');
    if (!cell || !root.contains(cell)) return null;
    const table = cell.closest('table');
    const r = cell.getBoundingClientRect();
    const s = scale();
    const tol = EDGE * s;
    const row = cell.parentElement;
    const col = Array.from(row.children).indexOf(cell);

    if (e.clientX >= r.right - tol) return { kind: 'col', table, cell, col };
    if (e.clientX <= r.left + tol && col > 0) return { kind: 'col', table, cell, col: col - 1 };
    if (e.clientY >= r.bottom - tol) return { kind: 'row', table, cell, row: Array.from(row.parentElement.children).indexOf(row) };
    return null;
  }

  root.addEventListener('mousemove', (e) => {
    if (drag) return;
    const edge = tableEdgeAt(e);
    root.style.cursor = edge ? (edge.kind === 'col' ? 'col-resize' : 'row-resize') : '';
  });
  root.addEventListener('mouseleave', () => { if (!drag) root.style.cursor = ''; });

  const startTableDrag = (edge, e) => {
    ensureTableWidths(edge.table);
    drag = {
      mode: 'tableEdge', kind: edge.kind, el: edge.table, index: edge.kind === 'col' ? edge.col : edge.row,
      x: e.clientX, y: e.clientY, s: scale(), max: contentWidth(quill),
      cols: columnWidths(edge.table), rows: rowHeights(edge.table)
    };
    startDragListeners();
  };

  const applyTableEdge = (e) => {
    if (drag.kind === 'col') {
      const dx = (e.clientX - drag.x) / drag.s;
      const cols = drag.cols.slice();
      const n = cols.length;
      cols[drag.index] = Math.round(clamp(drag.cols[drag.index] + dx, MIN_COL, drag.max - (n - 1) * MIN_COL));
      // the table may never be wider than the page: the columns to the right give way
      let excess = cols.reduce((a, b) => a + b, 0) - drag.max;
      for (let j = drag.index + 1; j < n && excess > 0; j++) {
        const take = Math.min(excess, cols[j] - MIN_COL);
        cols[j] -= take;
        excess -= take;
      }
      drag.result = { cols };
      setTableSizes(drag.el, cols, null, true);
    } else {
      const dy = (e.clientY - drag.y) / drag.s;
      const rows = drag.rows.slice();
      rows[drag.index] = Math.round(Math.max(MIN_ROW, drag.rows[drag.index] + dy));
      drag.result = { rows };
      setTableSizes(drag.el, null, rows, true);
    }
  };

  /* ===== table helpers ===== */

  const rowsOf = (table) => Array.from(table.querySelectorAll('tr'));
  const cellsOf = (tr) => Array.from(tr.children).filter((c) => c.tagName === 'TD' || c.tagName === 'TH');

  function columnWidths(table) {
    const first = rowsOf(table)[0];
    const s = scale();
    return first ? cellsOf(first).map((c) => Math.round(c.getBoundingClientRect().width / s)) : [];
  }

  function rowHeights(table) {
    const s = scale();
    return rowsOf(table).map((tr) => Math.round(tr.getBoundingClientRect().height / s));
  }

  // write widths / heights onto every cell (silent: no history entry while dragging)
  function setTableSizes(table, cols, rows, silent) {
    const source = silent ? 'silent' : 'user';
    rowsOf(table).forEach((tr, ri) => {
      cellsOf(tr).forEach((td, ci) => {
        const i = indexOf(td);
        if (i < 0) return;
        if (cols && cols[ci] != null) quill.formatLine(i, 1, 'cellwidth', `${cols[ci]}px`, source);
        if (rows && rows[ri] != null) quill.formatLine(i, 1, 'cellheight', `${rows[ri]}px`, source);
      });
    });
  }

  // a table that has never been resized gets explicit widths first, so nothing jumps
  function ensureTableWidths(table) {
    const first = rowsOf(table)[0];
    if (!first) return;
    if (cellsOf(first).every((c) => c.style.width)) return;
    setTableSizes(table, columnWidths(table), null, true);
  }

  // new rows / columns made with Table Tools copy the neighbours' sizes
  let syncing = false;
  function syncTables() {
    if (syncing) return;
    syncing = true;
    try {
      const max = contentWidth(quill);
      root.querySelectorAll('table').forEach((table) => {
        const rows = rowsOf(table);
        if (!rows.length) return;

        const sized = rows.some((tr) => cellsOf(tr).some((c) => c.style.width));
        if (sized) {
          const widths = [];
          rows.forEach((tr) => cellsOf(tr).forEach((c, i) => {
            const w = parseFloat(c.style.width);
            if (w && !widths[i]) widths[i] = w;
          }));
          const known = widths.filter(Boolean);
          const fallback = known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : 100;
          const n = Math.max(...rows.map((tr) => cellsOf(tr).length));
          const cols = [];
          let total = 0;
          for (let i = 0; i < n; i++) { cols[i] = widths[i] || fallback; total += cols[i]; }
          if (total > max) {
            const f = max / total;
            for (let i = 0; i < n; i++) cols[i] = Math.max(MIN_COL, Math.floor(cols[i] * f));
          }
          rows.forEach((tr) => cellsOf(tr).forEach((td, ci) => {
            const want = `${cols[ci]}px`;
            if (td.style.width !== want) {
              const i = indexOf(td);
              if (i >= 0) quill.formatLine(i, 1, 'cellwidth', want, 'silent');
            }
          }));
        }

        rows.forEach((tr) => {
          const cells = cellsOf(tr);
          const h = cells.map((c) => parseFloat(c.style.height)).find(Boolean);
          if (!h) return;
          cells.forEach((td) => {
            if (!td.style.height) {
              const i = indexOf(td);
              if (i >= 0) quill.formatLine(i, 1, 'cellheight', `${h}px`, 'silent');
            }
          });
        });
      });
    } finally {
      syncing = false;
    }
  }

  /* ===== pictures without a size (pasted / loaded) get a sensible one ===== */

  function normalizeImages() {
    root.querySelectorAll('img:not([width])').forEach((img) => {
      const apply = () => {
        if (!img.isConnected || img.hasAttribute('width') || !img.naturalWidth) return;
        const w = Math.round(Math.max(MIN_IMG, Math.min(img.naturalWidth, contentWidth(quill) * 0.7, 480)));
        const blot = Quill.find(img);
        if (blot) { blot.format('width', String(w)); quill.update('silent'); }
      };
      if (img.complete) apply();
      else img.addEventListener('load', apply, { once: true });
    });
  }

  /* ===== moving ===== */

  // Mouse down on a picture / grip: a move only starts after the pointer travelled a few px
  function startPotentialMove(e, obj, immediate = false) {
    drag = { mode: 'move-wait', obj, x: e.clientX, y: e.clientY, s: scale(), started: immediate };
    startDragListeners();
  }

  // where would the object land if dropped at this pointer position?
  const dropTarget = (obj, x, y) => {
    const s = scale();
    const pr = page.getBoundingClientRect();

    if (obj.kind === 'image') {
      let range = null;
      if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(x, y);
      else if (document.caretPositionFromPoint) {
        const p = document.caretPositionFromPoint(x, y);
        if (p) { range = document.createRange(); range.setStart(p.offsetNode, p.offset); }
      }
      if (!range || !root.contains(range.startContainer)) return null;
      try {
        const norm = quill.selection.normalizeNative(range);
        const r = norm && quill.selection.normalizedToRange(norm);
        if (!r) return null;
        const b = quill.getBounds(r.index);
        const rootBox = root.getBoundingClientRect();
        return { index: r.index, line: { left: b.left, top: b.top, width: 2, height: b.height, rootBox, pr, s } };
      } catch {
        return null;
      }
    }

    // tables / spreadsheets move between blocks
    const under = document.elementFromPoint(x, y);
    if (!under || !root.contains(under)) return null;
    let top = under;
    while (top && top.parentElement !== root) top = top.parentElement;
    if (!top || top === obj.el) return null;
    const blot = Quill.find(top, true);
    if (!blot) return null;
    const r = top.getBoundingClientRect();
    const before = y < r.top + r.height / 2;
    const index = before ? blot.offset(quill.scroll) : blot.offset(quill.scroll) + blot.length();
    return {
      index,
      line: { left: (r.left - pr.left) / s, top: ((before ? r.top : r.bottom) - pr.top) / s - 1, width: r.width / s, height: 3 }
    };
  };

  const showDropLine = (t) => {
    if (!t) { dropLine.style.display = 'none'; return; }
    const l = t.line;
    if (l.rootBox) {
      // picture: caret position is relative to the editor box
      const rb = l.rootBox;
      dropLine.style.left = `${(rb.left - l.pr.left) / l.s + l.left}px`;
      dropLine.style.top = `${(rb.top - l.pr.top) / l.s + l.top}px`;
    } else {
      dropLine.style.left = `${l.left}px`;
      dropLine.style.top = `${l.top}px`;
    }
    dropLine.style.width = `${l.width}px`;
    dropLine.style.height = `${l.height}px`;
    dropLine.style.display = 'block';
  };

  const finishMove = (e) => {
    dropLine.style.display = 'none';
    const obj = drag.obj;
    const t = dropTarget(obj, e.clientX, e.clientY);
    if (!t) return;

    const blot = Quill.find(obj.el, true);
    if (!blot) return;
    const start = blot.offset(quill.scroll);
    const len = blot.length();
    if (t.index >= start && t.index <= start + len) return; // dropped onto itself

    const content = quill.getContents(start, len);
    // delete first, then insert: a spreadsheet then keeps its own identity (no "(copy)")
    quill.updateContents(new Delta().retain(start).delete(len), 'user');
    const at = t.index > start ? t.index - len : t.index;
    quill.updateContents(new Delta().retain(at).concat(content), 'user');

    // select the object again at its new place
    setTimeout(() => {
  const el = obj.kind === 'image'
    ? quill.getLeaf(at)[0]?.domNode
    : (() => {
        const line = quill.getLine(at)[0];
        return line && line.domNode &&
          (obj.kind === 'table'
            ? line.domNode.closest('table')
            : line.domNode);
      })();

  lastSig = '';
  if (el && el.isConnected) {
    sel = null;
    select(obj.kind, el);
  } else {
    deselect();
  }
}, 0);
  };

  /* ===== shared mouse plumbing ===== */

  const onMove = (e) => {
    if (!drag) return;

    if (drag.mode === 'move-wait') {
      if (!drag.started && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
      drag.started = true;
      drag.mode = 'move';
    }

    if (drag.mode === 'move') {
      showDropLine(dropTarget(drag.obj, e.clientX, e.clientY));
      return;
    }
    if (drag.mode === 'resize') applyResize(e);
    else if (drag.mode === 'tableEdge') applyTableEdge(e);
  };

  const onUp = (e) => {
    const d = drag;
    stopDragListeners();
    if (!d) return;
    drag = d;
    try {
      if (d.mode === 'move') finishMove(e);
      else if (d.mode === 'resize') finishResize();
      else if (d.mode === 'tableEdge' && d.result) announce();
    } catch (err) {
      console.error('Object tools:', err);
    }
    drag = null;
    lastSig = '';
    if (sel) buildBar();
  };

  function startDragListeners() {
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('mouseup', onUp, true);
    document.body.classList.add('wo-dragging');
  }
  function stopDragListeners() {
    document.removeEventListener('mousemove', onMove, true);
    document.removeEventListener('mouseup', onUp, true);
    document.body.classList.remove('wo-dragging');
  }

  // pictures already in the loaded document
  setTimeout(() => { normalizeImages(); syncTables(); }, 0);
}
