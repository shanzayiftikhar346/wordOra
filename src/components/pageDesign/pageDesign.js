// pageDesign.js — one place for everything that is drawn AROUND the text of a page:
//   header, footer, page numbers, page color, page border and watermark.
//
// The settings live in `pageDesignStore` (shared by the Insert tab, the Design tab, the page
// overlay, the print preview and the saving code). They are saved with the document in the
// `pageDesign` field (see Editor.jsx), and drawn from the pure functions below, so the editor
// overlay (React) and the print pages (HTML text) always agree.
import { createStore, useStore } from '../tabFeatures/featureStore';

/* ---------------- geometry (all in CSS pixels, 96 dpi) ---------------- */

export const GEOM = {
  EDGE: 36, // header / footer start this far from the paper edge
  LINE: 18, // height of one line of header / footer text
  GAP: 16 // space kept between the header / footer and the body text
};

/* ---------------- defaults and store ---------------- */

export const DEFAULT_DESIGN = {
  headerFooter: { header: '', footer: '', headerAlign: 'left', footerAlign: 'left' },
  pageNumber: { enabled: false, position: 'bottom', align: 'center', format: '1', startAt: 1 },
  theme: 'default',
  colors: 'default',
  fonts: 'default',
  style: 'default',
  spacing: 'default',
  pageColor: '#ffffff',
  border: { style: 'none', color: '#000000', width: 2, inset: 24 },
  watermark: { text: '', color: '#9aa0b2', size: 110, layout: 'diagonal', opacity: 0.3 }
};

export const pageDesignStore = createStore(null, DEFAULT_DESIGN);

// What the header / footer editor is doing right now (not saved with the document)
export const hfUiStore = createStore(null, { editing: null, editPage: 0 });

const ALIGNS = ['left', 'center', 'right'];
const BORDER_STYLES = ['none', 'solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'shadow'];
const LAYOUTS = ['diagonal', 'horizontal'];

const num = (v, lo, hi, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};
const pick = (v, list, fallback) => (list.includes(v) ? v : fallback);
const hex = (v, fallback) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : fallback);
const str = (v, max) => String(v == null ? '' : v).slice(0, max);

// Anything read from a saved document goes through here, so bad / old data cannot break the page
export function normalizeDesign(raw) {
  const d = DEFAULT_DESIGN;
  const r = raw && typeof raw === 'object' ? raw : {};
  const hf = r.headerFooter || {};
  const pn = r.pageNumber || {};
  const bd = r.border || {};
  const wm = r.watermark || {};

  return {
    headerFooter: {
      header: str(hf.header, 2000),
      footer: str(hf.footer, 2000),
      headerAlign: pick(hf.headerAlign, ALIGNS, d.headerFooter.headerAlign),
      footerAlign: pick(hf.footerAlign, ALIGNS, d.headerFooter.footerAlign)
    },
    pageNumber: {
      enabled: !!pn.enabled,
      position: pick(pn.position, ['top', 'bottom'], d.pageNumber.position),
      align: pick(pn.align, ALIGNS, d.pageNumber.align),
      format: PAGE_NUMBER_FORMATS.some((f) => f.id === pn.format) ? pn.format : d.pageNumber.format,
      startAt: Math.round(num(pn.startAt, 1, 9999, 1))
    },
    theme: str(r.theme || d.theme, 40),
    colors: str(r.colors || d.colors, 40),
    fonts: str(r.fonts || d.fonts, 40),
    style: str(r.style || d.style, 40),
    spacing: str(r.spacing || d.spacing, 40),
    pageColor: hex(r.pageColor, d.pageColor),
    border: {
      style: pick(bd.style, BORDER_STYLES, d.border.style),
      color: hex(bd.color, d.border.color),
      width: Math.round(num(bd.width, 1, 12, d.border.width)),
      inset: Math.round(num(bd.inset, 8, 36, d.border.inset))
    },
    watermark: {
      text: str(wm.text, 60),
      color: hex(wm.color, d.watermark.color),
      size: Math.round(num(wm.size, 24, 240, d.watermark.size)),
      layout: pick(wm.layout, LAYOUTS, d.watermark.layout),
      opacity: num(wm.opacity, 0.05, 1, d.watermark.opacity)
    }
  };
}

export function loadDesign(raw) {
  pageDesignStore.set(normalizeDesign(raw));
}

// Change one group of settings, e.g. patchDesign('border', { color: '#ff0000' })
// ---- saving with the document ----
// The server stores a document as text (title + HTML), so the page design travels inside the
// saved HTML as one hidden element. It is added when saving and taken out again (before Quill
// sees the HTML) when a document is opened, so it never shows up in the text.

const DESIGN_ATTR = 'data-wo-design';

export function embedDesign(html, design) {
  try {
    const value = encodeURIComponent(JSON.stringify(design));
    return `${html || ''}<div ${DESIGN_ATTR}="${value}" style="display:none"></div>`;
  } catch {
    return html || '';
  }
}

// -> { html, design }  (design is null when the document has none)
export function extractDesign(html) {
  const text = String(html || '');
  if (!text.includes(DESIGN_ATTR)) return { html: text, design: null };

  try {
    const parsed = new DOMParser().parseFromString(text, 'text/html');
    let design = null;
    parsed.body.querySelectorAll(`[${DESIGN_ATTR}]`).forEach((node) => {
      try {
        design = JSON.parse(decodeURIComponent(node.getAttribute(DESIGN_ATTR)));
      } catch {
        // a damaged copy is ignored: the document opens with the default design
      }
      node.remove();
    });
    return { html: parsed.body.innerHTML, design };
  } catch {
    return { html: text, design: null };
  }
}

export function patchDesign(group, patch) {
  pageDesignStore.set((st) => ({
    [group]: { ...st[group], ...patch }
  }));
}

// Read one part of the design in a React component:  const pn = useDesignValue(d => d.pageNumber)
export function useDesignValue(select) {
  return select(useStore(pageDesignStore));
}

export const setDesign = (patch) => pageDesignStore.set(patch);

/* ---------------- page numbers ---------------- */

export const PAGE_NUMBER_FORMATS = [
  { id: '1', label: '1, 2, 3', style: 'decimal', tpl: '{n}' },
  { id: 'page', label: 'Page 1, Page 2', style: 'decimal', tpl: 'Page {n}' },
  { id: 'pageof', label: 'Page 1 of 4', style: 'decimal', tpl: 'Page {n} of {t}' },
  { id: 'dash', label: '- 1 -', style: 'decimal', tpl: '- {n} -' },
  { id: 'i', label: 'i, ii, iii', style: 'roman-lower', tpl: '{n}' },
  { id: 'I', label: 'I, II, III', style: 'roman-upper', tpl: '{n}' },
  { id: 'a', label: 'a, b, c', style: 'alpha-lower', tpl: '{n}' },
  { id: 'A', label: 'A, B, C', style: 'alpha-upper', tpl: '{n}' }
];

export function toRoman(n) {
  if (n < 1 || n > 3999) return String(n);
  const map = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'],
    [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
  let rest = n;
  let out = '';
  map.forEach(([v, s]) => { while (rest >= v) { out += s; rest -= v; } });
  return out;
}

export function toAlpha(n) {
  let rest = Math.max(1, n);
  let out = '';
  while (rest > 0) {
    const r = (rest - 1) % 26;
    out = String.fromCharCode(97 + r) + out;
    rest = Math.floor((rest - 1) / 26);
  }
  return out;
}

function styled(n, style) {
  if (style === 'roman-lower') return toRoman(n);
  if (style === 'roman-upper') return toRoman(n).toUpperCase();
  if (style === 'alpha-lower') return toAlpha(n);
  if (style === 'alpha-upper') return toAlpha(n).toUpperCase();
  return String(n);
}

// n = this page's number, total = the last page number
export function formatPageNumber(n, total, formatId) {
  const f = PAGE_NUMBER_FORMATS.find((x) => x.id === formatId) || PAGE_NUMBER_FORMATS[0];
  return f.tpl.replace('{n}', styled(n, f.style)).replace('{t}', styled(total, f.style));
}

// {page} and {pages} typed into a header / footer
export function fillTokens(text, n, total) {
  return String(text).replace(/\{page\}/gi, String(n)).replace(/\{pages\}/gi, String(total));
}

/* ---------------- header / footer geometry ---------------- */

const lineCount = (text) => (text ? String(text).split('\n').length : 0);

export function zoneHeights(design) {
  const { headerFooter: hf, pageNumber: pn } = design;
  const headerRows = lineCount(hf.header) + (pn.enabled && pn.position === 'top' ? 1 : 0);
  const footerRows = lineCount(hf.footer) + (pn.enabled && pn.position === 'bottom' ? 1 : 0);
  return { header: headerRows * GEOM.LINE, footer: footerRows * GEOM.LINE };
}

// The top / bottom page margin that keeps the body text clear of the header / footer
export function getPageInsets(design, margin) {
  const h = zoneHeights(design);
  return {
    top: h.header > 0 ? Math.max(margin, GEOM.EDGE + h.header + GEOM.GAP) : margin,
    bottom: h.footer > 0 ? Math.max(margin, GEOM.EDGE + h.footer + GEOM.GAP) : margin
  };
}

/* ---------------- border + watermark ---------------- */

export function borderStyleCss(border) {
  if (!border || border.style === 'none') return null;
  const w = Math.max(1, border.width);
  if (border.style === 'shadow') {
    return {
      border: `${w}px solid ${border.color}`,
      boxShadow: `4px 4px 0 ${border.color}`
    };
  }
  // double / groove / ridge need at least 3px to be visible
  const width = ['double', 'groove', 'ridge'].includes(border.style) ? Math.max(3, w) : w;
  return { border: `${width}px ${border.style} ${border.color}` };
}

// Shrinks the text if it would be wider than the page
export function fitWatermarkSize(text, size, pageW, pageH, layout) {
  const chars = Math.max(1, String(text).length);
  const room = layout === 'diagonal' ? Math.hypot(pageW, pageH) * 0.72 : pageW * 0.86;
  const wanted = chars * size * 0.62;
  return Math.max(16, Math.floor(wanted > room ? room / (chars * 0.62) : size));
}

/* ---------------- one page, as data ---------------- */

const rowsHeight = (rows) => rows.reduce((sum, r) => sum + lineCount(r.text) * GEOM.LINE, 0);

// dims = { width, height, margin }; index = 0 for the first page. Used by BOTH the editor
// overlay (PageChrome.jsx) and the print pages (chromeHtml below).
export function pageChromeSpec(design, dims, index, total) {
  const { headerFooter: hf, pageNumber: pn, border, watermark } = design;
  const first = pn.startAt;
  const n = first + index;
  const last = first + total - 1;
  const heights = zoneHeights(design);

  const rows = (text, align, pnRow) => {
    const out = [];
    if (text) out.push({ kind: 'text', text: fillTokens(text, n, last), align });
    if (pnRow) out.push({ kind: 'page', text: formatPageNumber(n, last, pn.format), align: pn.align });
    return out;
  };

  const headerRows = rows(hf.header, hf.headerAlign, false);
  if (pn.enabled && pn.position === 'top') headerRows.unshift({ kind: 'page', text: formatPageNumber(n, last, pn.format), align: pn.align });
  const footerRows = rows(hf.footer, hf.footerAlign, false);
  if (pn.enabled && pn.position === 'bottom') footerRows.push({ kind: 'page', text: formatPageNumber(n, last, pn.format), align: pn.align });

  const side = Math.max(24, dims.margin);
  const bd = borderStyleCss(border);

  return {
    pageNo: n,
    background: design.pageColor,
    border: bd
      ? { inset: border.inset, css: bd }
      : null,
    watermark: watermark.text.trim()
      ? {
        text: watermark.text.trim(),
        color: watermark.color,
        opacity: watermark.opacity,
        angle: watermark.layout === 'diagonal' ? -45 : 0,
        size: fitWatermarkSize(watermark.text.trim(), watermark.size, dims.width, dims.height, watermark.layout)
      }
      : null,
    header: headerRows.length
      ? { top: GEOM.EDGE, left: side, width: dims.width - side * 2, height: rowsHeight(headerRows), rows: headerRows }
      : null,
    footer: footerRows.length
      ? {
        top: dims.height - GEOM.EDGE - rowsHeight(footerRows),
        left: side,
        width: dims.width - side * 2,
        height: rowsHeight(footerRows),
        rows: footerRows
      }
      : null,
    heights
  };
}

/* ---------------- the same page as HTML text (for the print pages) ---------------- */

const esc = (t) =>
  String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const cssText = (o) =>
  Object.entries(o)
    .map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${v}`)
    .join(';');

export const ZONE_FONT = "13px/18px Arial,Helvetica,sans-serif";

// Everything that goes BEHIND the text (page border + watermark)
export function chromeBackHtml(spec, dims) {
  let out = '';
  if (spec.border) {
    const i = spec.border.inset;
    out += `<div style="position:absolute;box-sizing:border-box;left:${i}px;top:${i}px;width:${dims.width - i * 2}px;height:${dims.height - i * 2}px;${cssText(spec.border.css)}"></div>`;
  }
  if (spec.watermark) {
    const w = spec.watermark;
    out += `<div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(${w.angle}deg);white-space:nowrap;font:700 ${w.size}px Arial,Helvetica,sans-serif;color:${w.color};opacity:${w.opacity};line-height:1">${esc(w.text)}</div>`;
  }
  return out;
}

// Header and footer text + page numbers (in front of the page, in the margins)
export function chromeFrontHtml(spec) {
  const zone = (z) =>
    z
      ? `<div style="position:absolute;left:${z.left}px;top:${z.top}px;width:${z.width}px;font:${ZONE_FONT};color:#555">${z.rows
        .map((r) => `<div style="text-align:${r.align};white-space:pre-wrap;min-height:18px">${esc(r.text)}</div>`)
        .join('')}</div>`
      : '';
  return zone(spec.header) + zone(spec.footer);
}
