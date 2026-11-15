import { toExportHtml } from './quillHtml';
import { htmlToText } from './helpers';

function download(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const safeName = (title) =>
  title.replace(/[\\/:*?"<>|]+/g, '').trim() || 'document';

const escapeHtml = (text) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// An HTML file saved as .doc opens in Microsoft Word
export function exportAsWord(doc) {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title></head><body style="font-family:Calibri,Arial,sans-serif">${toExportHtml(doc.content)}</body></html>`;
  download(`${safeName(doc.title)}.doc`, html, 'application/msword');
}

export function exportAsHtml(doc) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title><style>body{font-family:Calibri,Arial,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;line-height:1.5;color:#111}</style></head><body>${toExportHtml(doc.content)}</body></html>`;
  download(`${safeName(doc.title)}.html`, html, 'text/html');
}

export function exportAsText(doc) {
  download(`${safeName(doc.title)}.txt`, htmlToText(doc.content), 'text/plain');
}

export function exportAllAsJson(docs) {
  download('wordora-documents.json', JSON.stringify(docs, null, 2), 'application/json');
}