// spreadsheetBlots.jsx — Quill integration.
//   spreadsheet : block embed. Value = the sheet JSON, so it is saved/restored inside the Delta.
//   cellref     : inline embed. Value = { ref: "C1", sheetId: null | "<id>" }.
//                 It keeps the reference (not the text) and re-reads the cell on every change.
//
// IMPORTANT: this module registers the blots when it is imported, so it must be imported
// before the Quill editor instance is created (importing InsertTab at app start does this).
import Quill from 'quill';
import { createRoot } from 'react-dom/client';
import Spreadsheet from './Spreadsheet';
import manager from './CellReferenceManager';

const BlockEmbed = Quill.import('blots/block/embed');
const Embed = Quill.import('blots/embed');

// Events that must never reach Quill while the user works inside the grid.
const ISOLATE = [
  'keydown', 'keyup', 'keypress', 'beforeinput', 'input',
  'paste', 'copy', 'cut', 'compositionstart', 'compositionend',
  'dragstart', 'drop'
];

/* ------------------------------------------------------------------ */
/* Spreadsheet blot                                                    */
/* ------------------------------------------------------------------ */

class SpreadsheetBlot extends BlockEmbed {
  static blotName = 'spreadsheet';
  static tagName = 'div';
  static className = 'wo-sheet';

  static create(value) {
    const node = super.create();
    const sheet = manager.claim(value, node); // may assign a new id for pasted copies

    node.setAttribute('contenteditable', 'false');
    node.dataset.sheetId = sheet.id;

    const root = createRoot(node);
    node.__root = root;
    root.render(<Spreadsheet sheetId={sheet.id} />);

    // React attached its listeners to `node` at createRoot(); these run after them,
    // so the grid works, but Quill (higher up) never sees the events.
    ISOLATE.forEach((ev) => node.addEventListener(ev, (e) => e.stopPropagation()));

    return node;
  }

  static value(node) {
    // A sheet that is open in the editor, or - when a saved document is opened - the
    // sheet stored in the HTML itself
    return manager.snapshot(node.dataset.sheetId) || manager.readDom(node);
  }

  detach() {
    const root = this.domNode.__root;
    super.detach();
    if (root) setTimeout(() => root.unmount(), 0);
  }
}

/* ------------------------------------------------------------------ */
/* Cell reference blot  (#C1)                                          */
/* ------------------------------------------------------------------ */

class CellRefBlot extends Embed {
  static blotName = 'cellref';
  static tagName = 'span';
  static className = 'wo-cellref';

  static create(value) {
    const node = super.create();
    const ref = String((value && value.ref) || '').toUpperCase();
    node.dataset.ref = ref;
    if (value && value.sheetId) node.dataset.sheetId = value.sheetId;
    node.textContent = '#' + ref; // replaced by the live value as soon as it is attached
    return node;
  }

  static value(node) {
    return { ref: node.dataset.ref, sheetId: node.dataset.sheetId || null };
  }
}

Quill.register(
  {
    'formats/spreadsheet': SpreadsheetBlot,
    'formats/cellref': CellRefBlot
  },
  true
);

/* ------------------------------------------------------------------ */
/* Live refresh of every #reference                                    */
/* ------------------------------------------------------------------ */

function updateChip(chip) {
  const r = manager.resolveRef(chip);
  const body = chip.querySelector('span[contenteditable="false"]') || chip;
  const text = r.state === 'empty' ? '  ' : r.text;

  if (body.textContent !== text) body.textContent = text;
  chip.classList.toggle('wo-cellref-error', r.state === 'error');
  chip.classList.toggle('wo-cellref-empty', r.state === 'empty');
  if (chip.title !== r.title) chip.title = r.title;
}

function refreshChips(quill) {
  quill.root.querySelectorAll('.wo-cellref').forEach(updateChip);
}

/* ------------------------------------------------------------------ */
/* Pin menu (right-click a reference)                                  */
/* ------------------------------------------------------------------ */

let menuEl = null;
let menuOff = null;

function closeMenu() {
  if (menuEl) menuEl.remove();
  if (menuOff) document.removeEventListener('mousedown', menuOff, true);
  menuEl = null;
  menuOff = null;
}

function openChipMenu(quill, chip, x, y) {
  closeMenu();
  const menu = document.createElement('div');
  menu.className = 'wo-chip-menu';
  menu.style.left = x + 'px';
  menu.style.top = y + 'px';

  const changed = () => {
    manager.docChanged();
    refreshChips(quill);
  };
  const add = (label, fn, active) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = (active ? '✓ ' : '') + label;
    b.addEventListener('click', () => { fn(); closeMenu(); });
    menu.appendChild(b);
  };

  add('Auto (nearest preceding spreadsheet)', () => {
    delete chip.dataset.sheetId;
    changed();
  }, !chip.dataset.sheetId);

  manager.listSheets(quill.root).forEach((s) =>
    add('Pin to ' + s.name, () => {
      chip.dataset.sheetId = s.id;
      changed();
    }, chip.dataset.sheetId === s.id)
  );

  document.body.appendChild(menu);
  menuEl = menu;
  menuOff = (e) => { if (!menu.contains(e.target)) closeMenu(); };
  document.addEventListener('mousedown', menuOff, true);
}

/* ------------------------------------------------------------------ */
/* Per-editor setup                                                    */
/* ------------------------------------------------------------------ */

// "#C1" followed by a delimiter. The delimiter is required so "#C10" is never read as "#C1" + "0".
const REF_RE = /(^|[^\w#])#([A-Za-z]{1,3}[0-9]{1,4})(?=[\s.,;:!?)\]}'"]|$)/g;

/* ------------------------------------------------------------------ */
/* Keep keyboard focus inside embedded widgets (FIX for "one letter")   */
/* ------------------------------------------------------------------ */
//
// Why this exists:
// Quill watches the whole editor for DOM changes. Whenever something changes (even
// inside our spreadsheet - React swapping a <div> for an <input>, or React updating the
// input's value) Quill remembers the browser selection, and after the change it puts
// that selection back (Selection.setNativeRange). Putting a selection back moves the
// keyboard focus to the editor, so the <input> loses focus after the first letter.
// Quill only does this when selection.hasFocus() says "the editor has focus", and it
// says yes whenever the focused element is anywhere inside the editor - including our
// <input>. We tell Quill "no" while focus is inside a spreadsheet / text box.
const WIDGET_SELECTOR = '.wo-sheet, .wo-textbox';

function protectEmbeddedWidgets(quill) {
  const selection = quill.selection;
  if (!selection || selection.__woFocusPatched || typeof selection.hasFocus !== 'function') return;
  selection.__woFocusPatched = true;

  const original = selection.hasFocus.bind(selection);

  selection.hasFocus = () => {
    const active = document.activeElement;
    if (active && active.closest && active.closest(WIDGET_SELECTOR)) return false;
    return original();
  };
}

export function setupSpreadsheetFeature(quill) {
  if (!quill || quill.__woSheetSetup) return;
  quill.__woSheetSetup = true;

  protectEmbeddedWidgets(quill);
  manager.attach(quill);
  const Delta = Quill.import('delta');

  let busy = false;
  let raf = null;
  const scheduleRefresh = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = null; refreshChips(quill); });
  };

  manager.subscribe(scheduleRefresh);

  // Turn typed "#C1" into a live reference once the user types a delimiter after it.
  const convertTypedReferences = () => {
    const range = quill.getSelection();
    const cur = range ? range.index : -1;
    const found = [];

    let idx = 0;
    quill.getContents().ops.forEach((op) => {
      if (typeof op.insert !== 'string') { idx += 1; return; }

      REF_RE.lastIndex = 0;
      let m;
      while ((m = REF_RE.exec(op.insert)) !== null) {
        const start = idx + m.index + m[1].length;
        const len = m[2].length + 1;
        // leave it alone while the cursor is still inside / right after it (user is typing)
        if (cur >= start && cur <= start + len) continue;
        found.push({ start, len, ref: m[2].toUpperCase(), attrs: op.attributes });
      }
      idx += op.insert.length;
    });

    if (!found.length) return;

    busy = true;
    try {
      for (let i = found.length - 1; i >= 0; i--) {
        const f = found[i];
        const d = new Delta().retain(f.start).delete(f.len).insert({ cellref: { ref: f.ref } }, f.attrs);
        quill.updateContents(d, 'user');
      }
    } finally {
      busy = false;
    }

    if (range) {
      const shift = found.reduce((n, f) => (f.start + f.len <= cur ? n + f.len - 1 : n), 0);
      quill.setSelection(cur - shift, range.length, 'silent');
    }
    scheduleRefresh();
  };

  quill.on('text-change', (delta, _old, source) => {
    scheduleRefresh(); // order of sheets/chips may have changed
    if (source !== 'user' || busy || !delta.ops.length) return;
    convertTypedReferences();
  });

  // Backspace right after a reference turns it back into editable "#C1" text.
  const key = quill.keyboard.bindings.Backspace ? 'Backspace' : 8;
  quill.keyboard.addBinding(
    { key: 'Backspace', collapsed: true },
    (range) => {
      if (range.index < 1) return true;
      const prev = quill.getContents(range.index - 1, 1).ops[0];
      if (!prev || !prev.insert || typeof prev.insert !== 'object' || !prev.insert.cellref) return true;

      const text = '#' + prev.insert.cellref.ref;
      quill.updateContents(
        new Delta().retain(range.index - 1).delete(1).insert(text, prev.attributes),
        'user'
      );
      quill.setSelection(range.index - 1 + text.length, 0, 'silent');
      return false;
    }
  );
  const list = quill.keyboard.bindings[key];
  if (list && list.length > 1) list.unshift(list.pop()); // run before Quill's own Backspace

  quill.root.addEventListener('contextmenu', (e) => {
    const chip = e.target.closest && e.target.closest('.wo-cellref');
    if (!chip) return;
    e.preventDefault();
    openChipMenu(quill, chip, e.clientX, e.clientY);
  });

  setTimeout(() => refreshChips(quill), 0); // references already in a loaded document
}

export { SpreadsheetBlot, CellRefBlot, refreshChips };
