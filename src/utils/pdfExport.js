import html2pdf from 'html2pdf.js';
import { getSettings, FONT_OPTIONS } from '../services/settingsService';
import { pageSize } from './printDocument';

const MARGIN_MM = 20;
const MM_TO_PX = 96 / 25.4;

// Creates a PDF from clean HTML and downloads it
export async function buildPdf(html, fileName) {
  const { printPaper, printOrientation, editorFont, editorFontSize } = getSettings();
  const font = FONT_OPTIONS.find((f) => f.id === editorFont);
  const family = font ? font.css : 'Calibri, Arial, sans-serif';
  const size = editorFontSize || '11pt';

  const page = pageSize(printPaper, printOrientation);
  const contentWidth = Math.round(page.w - MARGIN_MM * 2 * MM_TO_PX);

  const holder = document.createElement('div');
  holder.style.cssText = `position:absolute;left:-10000px;top:0;width:${contentWidth}px;background:#fff;`;
  holder.innerHTML = `
    <style>
      .wo-pdf{box-sizing:border-box;width:${contentWidth}px;font-family:${family};font-size:${size};line-height:1.42;color:#000;background:#fff}
      .wo-pdf p,.wo-pdf h1,.wo-pdf h2,.wo-pdf h3,.wo-pdf h4,.wo-pdf h5,.wo-pdf h6,.wo-pdf ul,.wo-pdf ol,.wo-pdf blockquote,.wo-pdf pre{margin:0;padding:0}
      .wo-pdf h1{font-size:2em}.wo-pdf h2{font-size:1.5em}.wo-pdf h3{font-size:1.17em}
      .wo-pdf ul,.wo-pdf ol{padding-left:1.5em}
      .wo-pdf table{border-collapse:collapse}
      .wo-pdf td,.wo-pdf th{box-sizing:border-box;border:1px solid #999;padding:4px}
      .wo-pdf table:has(td[style*="width"]){width:1px;table-layout:fixed}
      .wo-pdf a{color:#0563c1;text-decoration:underline}
      .wo-pdf img{max-width:100%;height:auto}
      .wo-pdf img[data-wrap="left"]{float:left;margin:4px 14px 8px 0}
      .wo-pdf img[data-wrap="right"]{float:right;margin:4px 0 8px 14px}
      .wo-pdf img[data-wrap="center"]{display:block;margin:6px auto}
    </style>
    <div class="wo-pdf">${html}</div>`;
  document.body.appendChild(holder);

  try {
    await html2pdf()
      .set({
        margin: MARGIN_MM,
        filename: `${fileName}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: {
          unit: 'mm',
          format: printPaper.toLowerCase(),
          orientation: printOrientation,
        },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', 'img', 'h1', 'h2', 'h3'] },
      })
      .from(holder.querySelector('.wo-pdf'))
      .save();
  } finally {
    holder.remove();
  }
}