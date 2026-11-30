import { toExportHtml } from './quillHtml';
import { getSettings, FONT_OPTIONS } from '../services/settingsService';
import { pageSize } from './printDocument';
import {
  getPageInsets,
  pageChromeSpec,
  chromeBackHtml,
  chromeFrontHtml
} from '../components/pageDesign/pageDesign';
import { designCss } from '../components/pageDesign/designTheme';

export const MARGINS = {
  narrow: { label: 'Narrow (0.5 in)', px: 48 },
  normal: { label: 'Normal (1 in)', px: 96 },
  wide: { label: 'Wide (1.25 in)', px: 120 },
};

export const SCALES = [50, 75, 90, 100, 125, 150];

const PAPER_CSS = { A3: 'A3', A4: 'A4', A5: 'A5', Letter: 'letter', Legal: 'legal' };

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The page setup of a document, filled in from the defaults in Settings
export function getPageSetup(doc) {
  const { printPaper, printOrientation } = getSettings();
  return {
    paper: printPaper,
    orientation: printOrientation,
    margin: 'normal',
    scale: 100,
    ...(doc && doc.page ? doc.page : {}),
  };
}

// The same styles are used to measure, to preview and to print
export function pageCss(design) {
  const { editorFont, editorFontSize } = getSettings();
  const font = FONT_OPTIONS.find((f) => f.id === editorFont);
  const family = font ? font.css : 'Calibri, Arial, sans-serif';
  const size = editorFontSize || '11pt';

  return `
.wo-pg{box-sizing:border-box;background:#fff;overflow:hidden;position:relative}
.wo-body{transform-origin:top left;color:#000;text-align:left;font-family:${family};font-size:${size};font-weight:400;font-style:normal;line-height:1.42;letter-spacing:normal;white-space:normal;text-transform:none}
.wo-body p,.wo-body h1,.wo-body h2,.wo-body h3,.wo-body h4,.wo-body h5,.wo-body h6,.wo-body ul,.wo-body ol,.wo-body blockquote,.wo-body pre{margin:0;padding:0}
.wo-body h1{font-size:2em}
.wo-body h2{font-size:1.5em}
.wo-body h3{font-size:1.17em}
.wo-body h4,.wo-body h5,.wo-body h6{font-size:1em}
.wo-body ul,.wo-body ol{padding-left:1.5em}
.wo-body table{border-collapse:collapse;width:100%;table-layout:fixed}
.wo-body td,.wo-body th{box-sizing:border-box;border:1px solid #8a8fa0;padding:6px 8px;vertical-align:top;word-wrap:break-word}
.wo-body table:has(td[style*="width"]){width:1px}
.wo-body img{height:auto}
.wo-body img[data-wrap="left"]{float:left;margin:4px 14px 8px 0}
.wo-body img[data-wrap="right"]{float:right;margin:4px 0 8px 14px}
.wo-body img[data-wrap="center"]{display:block;margin:6px auto}
.wo-body img{max-width:100%}
.wo-slice{overflow:hidden}
.wo-pg{-webkit-print-color-adjust:exact;print-color-adjust:exact}
${design ? designCss(design, '.wo-body') : ''}
`;
}

// Splits the document into pages, block by block (like the editor does)
export function paginate(contentHtml, setup, design) {
  const { w, h } = pageSize(setup.paper, setup.orientation);
  const mg = (MARGINS[setup.margin] || MARGINS.normal).px;
  const k = (Number(setup.scale) || 100) / 100;
  // header / footer need extra room at the top / bottom of every page
  const inset = design ? getPageInsets(design, mg) : { top: mg, bottom: mg };
  const layoutW = (w - mg * 2) / k;
  const availH = (h - inset.top - inset.bottom) / k;

  // Measure the blocks in a hidden, isolated box (shadow DOM)
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;';
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${pageCss(design)}</style><div class="wo-body" style="width:${layoutW}px">${toExportHtml(contentHtml)}</div>`;
  const body = shadow.querySelector('.wo-body');

  // Loose text (from imported files) gets its own paragraph
  Array.from(body.childNodes).forEach((node) => {
    if (node.nodeType === 3 && node.textContent.trim()) {
      const p = document.createElement('p');
      node.replaceWith(p);
      p.append(node);
    }
  });

  const pages = [[]];
  let used = 0;
  const newPage = () => {
    pages.push([]);
    used = 0;
  };

  Array.from(body.children).forEach((el) => {
    const style = getComputedStyle(el);
    const height =
      el.getBoundingClientRect().height +
      (parseFloat(style.marginTop) || 0) +
      (parseFloat(style.marginBottom) || 0);

    if (height > availH) {
      // Taller than a page: shown in slices, one slice per page
      if (used > 0) newPage();
      let offset = 0;
      while (offset < height) {
        const slice = Math.min(availH, height - offset);
        pages[pages.length - 1].push({ html: el.outerHTML, offset, height: slice, sliced: true });
        offset += slice;
        if (offset < height) newPage();
        else used = slice;
      }
      return;
    }

    if (used + height > availH && used > 0) newPage();
    pages[pages.length - 1].push({ html: el.outerHTML, offset: 0, height, sliced: false });
    used += height;
  });

  host.remove();

  const filled = pages.filter((page) => page.length > 0);
  return { pages: filled.length ? filled : [[]], w, h, mg, k, layoutW, top: inset.top, bottom: inset.bottom, design: design || null };
}

// The HTML of one page (used by the preview and by printing)
export function pageMarkup(page, d, index = 0, total = 1) {
  const blocks = page
    .map((b) =>
      b.sliced
        ? `<div class="wo-slice" style="height:${b.height}px"><div style="margin-top:-${b.offset}px">${b.html}</div></div>`
        : b.html
    )
    .join('');

  const design = d.design;
  let back = '';
  let front = '';
  if (design) {
    const dims = { width: d.w, height: d.h, margin: d.mg };
    const spec = pageChromeSpec(design, dims, index, total);
    back = chromeBackHtml(spec, dims);
    front = chromeFrontHtml(spec);
  }
  const bg = design ? `background:${design.pageColor};` : '';

  return `<div class="wo-pg" style="width:${d.w}px;height:${d.h}px;padding:${d.top ?? d.mg}px ${d.mg}px ${d.bottom ?? d.mg}px;${bg}">${back}<div class="wo-body" style="position:relative;width:${d.layoutW}px;transform:scale(${d.k})">${blocks}</div>${front}</div>`;
}

// A complete page for the print frame, with only the chosen pages
export function buildPrintDocument(pagination, indexes, setup, title) {
  const { w, h } = pagination;
  const sheets = indexes
    .map((i) => `<div class="wo-sheet">${pageMarkup(pagination.pages[i], pagination, i, pagination.pages.length)}</div>`)
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeHtml(title || 'Document')}</title>
<style>
@page{size:${PAPER_CSS[setup.paper] || 'A4'} ${setup.orientation};margin:0}
html,body{margin:0;padding:0;background:#fff}
${pageCss(pagination.design)}
.wo-sheet{width:${w}px;height:${h - 2}px;overflow:hidden}
.wo-sheet:not(:last-child){break-after:page;page-break-after:always}
</style>
</head>
<body>${sheets}</body>
</html>`;
}

// "1-3, 5, 8-" into a list of page numbers, or an error message
export function parsePageRange(text, total) {
  const value = text.trim();
  if (!value) return { error: 'Enter the pages to print, for example 1-3, 5.' };

  const set = new Set();
  const parts = value.split(',');
  for (const part of parts) {
    const piece = part.trim();
    const match = piece.match(/^(\d+)(?:\s*-\s*(\d*))?$/);
    if (!match) return { error: `"${piece}" is not a valid page or range.` };

    const from = Number(match[1]);
    let to = from;
    if (match[2] !== undefined) to = match[2] === '' ? total : Number(match[2]);

    if (from < 1 || to < from || to > total) {
      return { error: `Pages must be between 1 and ${total}.` };
    }
    for (let i = from; i <= to; i += 1) set.add(i);
  }
  return { pages: [...set].sort((a, b) => a - b) };
}