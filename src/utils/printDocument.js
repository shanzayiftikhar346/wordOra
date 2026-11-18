import { toExportHtml } from './quillHtml';
import { getSettings, FONT_OPTIONS } from '../services/settingsService';

export const PAPER_SIZES = {
  A4: { label: 'A4 (210 × 297 mm)', w: 794, h: 1123 },
  A3: { label: 'A3 (297 × 420 mm)', w: 1123, h: 1587 },
  Letter: { label: 'Letter (8.5 × 11 in)', w: 816, h: 1056 },
  Legal: { label: 'Legal (8.5 × 14 in)', w: 816, h: 1344 },
  A5: { label: 'A5 (148 × 210 mm)', w: 559, h: 794 },
};

// Page size in pixels (96 dpi) for the chosen paper and orientation
export function pageSize(paper, orientation) {
  const base = PAPER_SIZES[paper] || PAPER_SIZES.A4;
  return orientation === 'landscape' ? { w: base.h, h: base.w } : { w: base.w, h: base.h };
}

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// A complete, stand-alone page that holds only the document
export function buildPrintHtml(
  content,
  { paper = 'A4', orientation = 'portrait', title = 'Document' } = {}
) {
  const { w } = pageSize(paper, orientation);
  const { editorFont, editorFontSize } = getSettings();
  const font = FONT_OPTIONS.find((f) => f.id === editorFont);
  const family = font ? font.css : 'Calibri, Arial, sans-serif';
  const size = editorFontSize || '11pt';

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
@page { size: ${paper} ${orientation}; margin: 20mm; }
html, body { margin: 0; background: #fff; }
body { font-family: ${family}; font-size: ${size}; line-height: 1.42; color: #000; }
p, h1, h2, h3, h4, h5, h6, ul, ol, blockquote, pre { margin: 0; padding: 0; }
h1 { font-size: 2em; }
h2 { font-size: 1.5em; }
h3 { font-size: 1.17em; }
ul, ol { padding-left: 1.5em; }
table { border-collapse: collapse; }
img { max-width: 100%; }
@media screen { body { box-sizing: border-box; width: ${w}px; padding: 20mm; } }
@media print { body { width: auto; padding: 0; } }
</style>
</head>
<body>${toExportHtml(content)}</body>
</html>`;
}

// Prints the page in a hidden frame, so nothing else on screen is printed
export function printHtml(html) {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  frame.srcdoc = html;
  frame.onload = () => {
    const win = frame.contentWindow;
    win.onafterprint = () => frame.remove();
    win.focus();
    win.print();
  };
  document.body.appendChild(frame);
  window.setTimeout(() => frame.remove(), 5 * 60 * 1000);
}