import { toExportHtml } from './quillHtml';

export const FORMATS = {
  docx: { ext: '.docx', label: 'Word Document (.docx)' },
  pdf: { ext: '.pdf', label: 'PDF (.pdf)' },
};

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Creates a real file from the editor content and downloads it.
// The libraries load only now, so the rest of the app stays fast.
export async function downloadFile(content, format, fileName) {
  if (typeof content !== 'string') throw new Error('NO_CONTENT');
  const html = toExportHtml(content);

  if (format === 'docx') {
    const { buildDocxBlob } = await import('./docxExport');
    saveBlob(await buildDocxBlob(html), `${fileName}.docx`);
    return;
  }

  if (format === 'pdf') {
    const { buildPdf } = await import('./pdfExport');
    await buildPdf(html, fileName);
    return;
  }

  throw new Error('UNSUPPORTED_FORMAT');
}