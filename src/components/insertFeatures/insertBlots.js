// insertBlots.js — custom Quill formats for the rest of the Insert tab.
//   bookmark, crossref, shape (shapes + icons), smartart, textbox (also header/footer),
//   wordart, pagenum, and the "dropcap" block format.
// Registers on import — import before the editor is created (InsertTab imports it).
import Quill from 'quill';
import manager from '../spreadsheet/CellReferenceManager';

const BlockEmbed = Quill.import('blots/block/embed');
const Embed = Quill.import('blots/embed');

const ISOLATE = [
  'keydown', 'keyup', 'keypress', 'beforeinput', 'input',
  'paste', 'copy', 'cut', 'compositionstart', 'compositionend', 'dragstart', 'drop'
];

/* ---------------- static SVG artwork (whitelisted, never user HTML) ---------------- */

export const SHAPES = {
  rectangle: '<rect x="5" y="15" width="90" height="70"/>',
  rounded: '<rect x="5" y="15" width="90" height="70" rx="16"/>',
  ellipse: '<ellipse cx="50" cy="50" rx="45" ry="35"/>',
  triangle: '<polygon points="50,8 95,92 5,92"/>',
  diamond: '<polygon points="50,5 95,50 50,95 5,50"/>',
  arrow: '<polygon points="5,35 60,35 60,15 95,50 60,85 60,65 5,65"/>',
  star: '<polygon points="50,5 61,38 96,38 68,59 79,92 50,72 21,92 32,59 4,38 39,38"/>',
  line: '<line x1="5" y1="50" x2="95" y2="50" stroke-width="4"/>'
};

export const ICONS = {
  check: '<path d="M4 12l6 6L20 6" fill="none" stroke-width="3"/>',
  cross: '<path d="M6 6l12 12M18 6L6 18" fill="none" stroke-width="3"/>',
  heart: '<path d="M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z"/>',
  star: '<path d="M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18l-6.5 4 1.7-7.4-5.7-5 7.5-.7z"/>',
  home: '<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>',
  mail: '<path d="M3 6h18v12H3zM3 6l9 7 9-7" fill="none" stroke-width="2"/>',
  bell: '<path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM10 19a2 2 0 0 0 4 0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" fill="none" stroke-width="2"/>'
};

// kind is "shape:rectangle" or "icon:heart"
export function svgFor(kind) {
  const [group, name] = String(kind).split(':');
  if (group === 'shape' && SHAPES[name]) {
    return { viewBox: '0 0 100 100', body: SHAPES[name] };
  }
  if (group === 'icon' && ICONS[name]) {
    return { viewBox: '0 0 24 24', body: ICONS[name] };
  }
  return null;
}

/* ---------------- shape / icon ---------------- */

class ShapeBlot extends Embed {
  static blotName = 'shape';
  static tagName = 'span';
  static className = 'wo-shape';

  static create(value) {
    const node = super.create();
    const kind = (value && value.kind) || 'shape:rectangle';
    const art = svgFor(kind);
    node.dataset.kind = kind;
    if (art) {
      const isIcon = kind.startsWith('icon:');
      node.innerHTML =
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${art.viewBox}" ` +
        `class="${isIcon ? 'wo-icon-svg' : 'wo-shape-svg'}" fill="#2b579a" stroke="#2b579a">` +
        art.body +
        '</svg>';
    }
    return node;
  }

  static value(node) {
    return { kind: node.dataset.kind };
  }
}

/* ---------------- bookmark + cross-reference ---------------- */

class BookmarkBlot extends Embed {
  static blotName = 'bookmark';
  static tagName = 'span';
  static className = 'wo-bookmark';

  static create(value) {
    const node = super.create();
    node.dataset.name = String((value && value.name) || '');
    node.title = 'Bookmark: ' + node.dataset.name;
    node.textContent = '⚑';
    return node;
  }

  static value(node) {
    return { name: node.dataset.name };
  }
}

class CrossRefBlot extends Embed {
  static blotName = 'crossref';
  static tagName = 'span';
  static className = 'wo-crossref';

  static create(value) {
    const node = super.create();
    node.dataset.name = String((value && value.name) || '');
    node.textContent = node.dataset.name;
    return node;
  }

  static value(node) {
    return { name: node.dataset.name };
  }
}

/* ---------------- page number ---------------- */

class PageNumBlot extends Embed {
  static blotName = 'pagenum';
  static tagName = 'span';
  static className = 'wo-pagenum';

  static create() {
    const node = super.create();
    node.textContent = '1';
    return node;
  }

  static value() {
    return true;
  }
}

/* ---------------- WordArt ---------------- */

class WordArtBlot extends Embed {
  static blotName = 'wordart';
  static tagName = 'span';
  static className = 'wo-wordart';

  static create(value) {
    const node = super.create();
    const style = Math.min(4, Math.max(1, parseInt(value && value.style, 10) || 1));
    node.dataset.style = String(style);
    node.dataset.text = String((value && value.text) || '');
    node.classList.add('wo-wordart-' + style);
    node.textContent = node.dataset.text;
    return node;
  }

  static value(node) {
    return { text: node.dataset.text, style: Number(node.dataset.style) };
  }
}

/* ---------------- SmartArt ---------------- */

class SmartArtBlot extends BlockEmbed {
  static blotName = 'smartart';
  static tagName = 'div';
  static className = 'wo-smartart';

  static create(value) {
    const node = super.create();
    const type = ['process', 'cycle', 'list'].includes(value && value.type) ? value.type : 'process';
    const items = ((value && value.items) || []).map(String).filter(Boolean).slice(0, 12);
    node.setAttribute('contenteditable', 'false');
    node.dataset.type = type;
    node.dataset.items = JSON.stringify(items);
    node.classList.add('wo-smartart-' + type);

    items.forEach((text, i) => {
      const box = document.createElement('div');
      box.className = 'wo-sa-box';
      box.textContent = text;
      node.appendChild(box);
      if (type !== 'list' && (i < items.length - 1 || type === 'cycle')) {
        const arrow = document.createElement('span');
        arrow.className = 'wo-sa-arrow';
        arrow.textContent = type === 'cycle' && i === items.length - 1 ? '↻' : '→';
        node.appendChild(arrow);
      }
    });
    return node;
  }

  static value(node) {
    let items = [];
    try { items = JSON.parse(node.dataset.items || '[]'); } catch { /* ignore */ }
    return { type: node.dataset.type, items };
  }
}

/* ---------------- Text box (also used for Header / Footer) ---------------- */

class TextBoxBlot extends BlockEmbed {
  static blotName = 'textbox';
  static tagName = 'div';
  static className = 'wo-textbox';

  static create(value) {
    const node = super.create();
    const variant = ['box', 'header', 'footer'].includes(value && value.variant) ? value.variant : 'box';
    node.setAttribute('contenteditable', 'false');
    node.dataset.variant = variant;
    node.classList.add('wo-textbox-' + variant);

    const body = document.createElement('div');
    body.className = 'wo-textbox-body';
    body.setAttribute('contenteditable', 'true');
    body.setAttribute(
      'data-placeholder',
      variant === 'box'
        ? 'Type here'
        : (variant === 'header' ? 'Header' : 'Footer') + '  (type {page} for the page number)'
    );
    body.textContent = String((value && value.text) || '');
    node.appendChild(body);

    body.addEventListener('paste', (e) => {
      e.preventDefault();
      document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    });
    body.addEventListener('input', () => manager.docChanged());
    ISOLATE.forEach((ev) => node.addEventListener(ev, (e) => e.stopPropagation()));
    return node;
  }

  static value(node) {
    const body = node.querySelector('.wo-textbox-body');
    return { text: body ? body.innerText.replace(/\n$/, '') : '', variant: node.dataset.variant };
  }
}

/* ---------------- Drop cap (block format) ---------------- */

const Parchment = Quill.import('parchment');
const ClassAttr = Parchment.ClassAttributor || (Parchment.Attributor && Parchment.Attributor.Class);
const dropCap = new ClassAttr('dropcap', 'wo-dropcap', { scope: Parchment.Scope.BLOCK, whitelist: ['on'] });

Quill.register(
  {
    'formats/shape': ShapeBlot,
    'formats/bookmark': BookmarkBlot,
    'formats/crossref': CrossRefBlot,
    'formats/pagenum': PageNumBlot,
    'formats/wordart': WordArtBlot,
    'formats/smartart': SmartArtBlot,
    'formats/textbox': TextBoxBlot,
    'formats/dropcap': dropCap
  },
  true
);

/* ---------------- helpers used by InsertTab ---------------- */

export function listBookmarks(quill) {
  return Array.from(quill.root.querySelectorAll('.wo-bookmark')).map((n) => n.dataset.name);
}

// "Page N" = number of page breaks before the field + 1
function updatePageNumbers(quill) {
  const nodes = quill.root.querySelectorAll('.wo-pagenum');
  if (!nodes.length) return;
  nodes.forEach((node) => {
    const blot = Quill.find(node);
    if (!blot) return;
    const index = quill.getIndex(blot);
    const before = quill.getContents(0, index).ops.filter((o) => o.insert && o.insert.pageBreak).length;
    const body = node.querySelector('span[contenteditable="false"]') || node;
    const text = String(before + 1);
    if (body.textContent !== text) body.textContent = text;
  });
}

function updateCrossRefs(quill) {
  const names = new Set(listBookmarks(quill));
  quill.root.querySelectorAll('.wo-crossref').forEach((node) => {
    const missing = !names.has(node.dataset.name);
    node.classList.toggle('wo-crossref-missing', missing);
    node.title = missing ? 'Bookmark not found' : 'Go to bookmark: ' + node.dataset.name;
  });
}

// Header / footer on EVERY page.
// The real Header block is page 1's header and the real Footer block is the last page's
// footer. For every page break we show a copy of the footer (end of the page before it)
// and of the header (start of the page after it), with {page} replaced by that page's number.
// The copies are drawn by CSS from data attributes on the page-break node (not editable,
// nothing is added to the document content).
function pageBreakSelector() {
  try {
    const PB = Quill.import('formats/pageBreak');
    if (!PB || !PB.tagName) return null;
    const tag = Array.isArray(PB.tagName) ? PB.tagName[0] : PB.tagName;
    return String(tag).toLowerCase() + (PB.className ? '.' + PB.className : '');
  } catch {
    return null;
  }
}

function setAttr(node, name, value) {
  if (value) {
    if (node.getAttribute(name) !== value) node.setAttribute(name, value);
  } else if (node.hasAttribute(name)) {
    node.removeAttribute(name);
  }
}

function updateRepeatedHeaderFooter(quill) {
  const selector = pageBreakSelector();
  if (!selector) return;

  const read = (variant) => {
    const body = quill.root.querySelector(`.wo-textbox-${variant} .wo-textbox-body`);
    return body ? body.innerText.trim() : '';
  };
  const header = read('header');
  const footer = read('footer');
  const fill = (text, page) => text.replace(/\{page\}/gi, String(page));

  quill.root.querySelectorAll(selector).forEach((node, i) => {
    node.classList.add('wo-pb');
    setAttr(node, 'data-wo-footer', footer ? fill(footer, i + 1) : '');
    setAttr(node, 'data-wo-header', header ? fill(header, i + 2) : '');
  });
}

export function setupInsertFeatures(quill) {
  if (!quill || quill.__woInsertSetup) return;
  quill.__woInsertSetup = true;

  let timer = null;
  const refresh = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      updatePageNumbers(quill);
      updateCrossRefs(quill);
      updateRepeatedHeaderFooter(quill);
    }, 150);
  };

  quill.on('text-change', refresh);
  refresh();

  quill.root.addEventListener('click', (e) => {
    const link = e.target.closest && e.target.closest('.wo-crossref');
    if (!link) return;
    const target = Array.from(quill.root.querySelectorAll('.wo-bookmark')).find(
      (n) => n.dataset.name === link.dataset.name
    );
    if (target) target.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
}

export function toEmbedVideoUrl(raw) {
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : 'https://' + raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

  const host = url.hostname.replace(/^www\./, '');
  if (host === 'youtu.be') {
    const id = url.pathname.slice(1);
    return /^[\w-]{6,20}$/.test(id) ? `https://www.youtube.com/embed/${id}` : null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (url.pathname.startsWith('/embed/')) return url.href.replace(/^http:/, 'https:');
    const id = url.searchParams.get('v');
    return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube.com/embed/${id}` : null;
  }
  if (host === 'vimeo.com') {
    const id = url.pathname.split('/').filter(Boolean)[0];
    return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null; // only YouTube and Vimeo are accepted
}
