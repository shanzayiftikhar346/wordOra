// layoutFeatures.js — Layout tab logic: page setup math, paragraph formats, object arranging.
//
// IMPORTANT: this module registers Quill formats when it is imported, so it must be imported
// before the Quill editor is created (Editor.jsx imports LayoutTab at app start, like InsertTab).
import Quill from 'quill';

const Parchment = Quill.import('parchment');

/* ---------------- paragraph formats ---------------- */
// Right indent / spacing are stored in the document (Delta) as paragraph styles.
// NOTE: spacing BEFORE uses padding-top, because the pagination code in Editor.jsx owns
// each paragraph's margin-top. Spacing AFTER uses margin-bottom (not touched by pagination).
const IndentRight = new Parchment.StyleAttributor('indentright', 'padding-right', {
  scope: Parchment.Scope.BLOCK
});
const SpaceBefore = new Parchment.StyleAttributor('spacebefore', 'padding-top', {
  scope: Parchment.Scope.BLOCK
});
const SpaceAfter = new Parchment.StyleAttributor('spaceafter', 'margin-bottom', {
  scope: Parchment.Scope.BLOCK
});
Quill.register(IndentRight, true);
Quill.register(SpaceBefore, true);
Quill.register(SpaceAfter, true);

export const SPACING_STEPS = [0, 6, 12, 18, 24, 36];
export const INDENT_STEP_PT = 36; // 0.5 inch

export function changeLeftIndent(quill, delta) {
  const r = quill.getSelection(true);
  const cur = parseInt(quill.getFormat(r.index, 0).indent || 0, 10);
  const next = delta === 0 ? 0 : Math.max(0, Math.min(8, cur + delta));
  quill.formatLine(r.index, r.length, 'indent', next || false, 'user');
  quill.focus();
}

export function changeRightIndent(quill, delta) {
  const r = quill.getSelection(true);
  const cur = parseFloat(quill.getFormat(r.index, 0).indentright) || 0;
  const next = delta === 0 ? 0 : Math.max(0, Math.min(360, cur + delta * INDENT_STEP_PT));
  quill.formatLine(r.index, r.length, 'indentright', next > 0 ? next + 'pt' : false, 'user');
  quill.focus();
}

export function setSpacing(quill, which, pt) {
  const r = quill.getSelection(true);
  quill.formatLine(r.index, r.length, which, pt > 0 ? pt + 'pt' : false, 'user');
  quill.focus();
}

export function currentSpacing(quill, which) {
  if (!quill) return 0;
  const r = quill.getSelection();
  if (!r) return 0;
  return parseFloat(quill.getFormat(r.index, 0)[which]) || 0;
}

/* ---------------- page setup ---------------- */

// Sizes in CSS pixels at 96 dpi (the editor's page is 794 x 1123 = A4).
export const PAGE_SIZES = {
  A4: { label: 'A4', w: 794, h: 1123, desc: '21 cm × 29.7 cm' },
  A5: { label: 'A5', w: 559, h: 794, desc: '14.8 cm × 21 cm' },
  A3: { label: 'A3', w: 1123, h: 1587, desc: '29.7 cm × 42 cm' },
  Letter: { label: 'Letter', w: 816, h: 1056, desc: '8.5" × 11"' },
  Legal: { label: 'Legal', w: 816, h: 1344, desc: '8.5" × 14"' }
};

export const MARGIN_PRESETS = [
  { id: 'normal', label: 'Normal', px: 96, desc: '1" all sides' },
  { id: 'narrow', label: 'Narrow', px: 48, desc: '0.5" all sides' },
  { id: 'moderate', label: 'Moderate', px: 72, desc: '0.75" all sides' },
  { id: 'wide', label: 'Wide', px: 144, desc: '1.5" all sides' }
];

export const DEFAULT_PAGE_SETUP = { size: 'A4', orientation: 'portrait', margin: 96 };

export function getPageDims(setup) {
  const s = { ...DEFAULT_PAGE_SETUP, ...(setup || {}) };
  const size = PAGE_SIZES[s.size] || PAGE_SIZES.A4;
  const landscape = s.orientation === 'landscape';
  const width = landscape ? size.h : size.w;
  const height = landscape ? size.w : size.h;
  // never let the margins eat more than a third of the smaller side
  const margin = Math.max(24, Math.min(Number(s.margin) || 96, Math.floor(Math.min(width, height) / 3)));
  return { width, height, margin };
}

const SETUP_KEY = 'wordora.pagesetup.';

// BACKEND INTEGRATION POINT: page setup is saved per document in localStorage for now.
// Replace with a document field saved by the backend.
export function loadPageSetup(docId) {
  try {
    const raw = localStorage.getItem(SETUP_KEY + docId);
    if (raw) return { ...DEFAULT_PAGE_SETUP, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return { ...DEFAULT_PAGE_SETUP };
}

export function savePageSetup(docId, setup) {
  try {
    localStorage.setItem(SETUP_KEY + docId, JSON.stringify(setup));
  } catch {
    // ignore
  }
}

/* ---------------- arranging objects (pictures, shapes, text boxes ...) ---------------- */
// The selected object is the last picture / shape / text box the user clicked in the page.
// These changes are applied to the element itself (they are visible and printed, but they are
// not part of the Quill Delta, so they do not survive a reload — see the report).

const OBJECT_SELECTOR = 'img, .wo-textbox-box, .wo-shape, .wo-wordart, .wo-smartart, .ql-video';

let selectedObject = null;

export function getSelectedObject() {
  return selectedObject && selectedObject.isConnected ? selectedObject : null;
}

export function setupLayoutFeatures(quill) {
  if (!quill || quill.__woLayoutSetup) return;
  quill.__woLayoutSetup = true;

  quill.root.addEventListener('mousedown', (e) => {
    const el = e.target.closest && e.target.closest(OBJECT_SELECTOR);
    if (selectedObject) selectedObject.classList.remove('wo-object-selected');
    selectedObject = el && quill.root.contains(el) ? el : null;
    if (selectedObject) selectedObject.classList.add('wo-object-selected');
  });
}

export const NO_OBJECT_MESSAGE = 'Click a picture, shape or text box in the page first, then try again.';

export function setPosition(el, kind) {
  el.style.float = '';
  el.style.display = '';
  el.style.margin = '';
  if (kind === 'left') { el.style.float = 'left'; el.style.margin = '4px 12px 4px 0'; }
  else if (kind === 'right') { el.style.float = 'right'; el.style.margin = '4px 0 4px 12px'; }
  else if (kind === 'center') { el.style.display = 'block'; el.style.margin = '4px auto'; }
}

export function setWrap(el, kind) {
  if (kind === 'inline') {
    el.style.float = ''; el.style.clear = ''; el.style.position = ''; el.style.zIndex = '';
    if (el.style.display === 'block') el.style.display = '';
  } else if (kind === 'square') {
    if (!el.style.float) { el.style.float = 'left'; el.style.margin = '4px 12px 4px 0'; }
    el.style.clear = ''; el.style.position = ''; el.style.zIndex = '';
  } else if (kind === 'topbottom') {
    el.style.float = ''; el.style.display = 'block'; el.style.clear = 'both'; el.style.margin = '8px 0';
  } else if (kind === 'behind') {
    el.style.position = 'relative'; el.style.zIndex = '-1';
  } else if (kind === 'front') {
    el.style.position = 'relative'; el.style.zIndex = '10';
  }
}

export function bringForward(el, step) {
  const z = (parseInt(el.style.zIndex || '0', 10) || 0) + step;
  el.style.zIndex = String(z);
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
}

export function alignObject(quill, el, how) {
  if (how === 'left' || how === 'center' || how === 'right') {
    // align the paragraph that holds the object — this one IS saved in the document
    const blot = Quill.find(el, true) || Quill.find(el);
    let index = -1;
    try {
      if (blot) index = quill.getIndex(blot);
    } catch {
      index = -1;
    }
    if (index < 0) {
      const sel = quill.getSelection();
      index = sel ? sel.index : 0;
    }
    quill.formatLine(index, 1, 'align', how === 'left' ? false : how, 'user');
  } else {
    el.style.verticalAlign = how; // top | middle | bottom
  }
}

export function rotateObject(el, how) {
  let rot = parseInt(el.dataset.rot || '0', 10);
  let fx = el.dataset.flipx === '1';
  let fy = el.dataset.flipy === '1';
  if (how === 'right') rot = (rot + 90) % 360;
  else if (how === 'left') rot = (rot + 270) % 360;
  else if (how === 'flipx') fx = !fx;
  else if (how === 'flipy') fy = !fy;
  else { rot = 0; fx = false; fy = false; }
  el.dataset.rot = String(rot);
  el.dataset.flipx = fx ? '1' : '0';
  el.dataset.flipy = fy ? '1' : '0';
  el.style.transform = rot || fx || fy
    ? `rotate(${rot}deg) scale(${fx ? -1 : 1}, ${fy ? -1 : 1})`
    : '';
  if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block';
}
