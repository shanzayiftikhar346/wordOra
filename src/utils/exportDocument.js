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

// An HTML file saved as .doc opens in Microsoft Word
export function exportAsWord(doc) {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${safeName(doc.title)}</title></head><body style="font-family:Calibri,Arial,sans-serif">${doc.content}</body></html>`;
  download(`${safeName(doc.title)}.doc`, html, 'application/msword');
}

export function exportAsText(doc) {
  const withBreaks = doc.content.replace(
    /<\/(p|h[1-6]|li|tr|div)>|<br\s*\/?>/gi,
    '\n'
  );
  const box = document.createElement('div');
  box.innerHTML = withBreaks;
  const text = box.textContent.replace(/\n{3,}/g, '\n\n').trim();
  download(`${safeName(doc.title)}.txt`, text, 'text/plain');
}
export function exportAllAsJson(docs) {
  download('wordora-documents.json', JSON.stringify(docs, null, 2), 'application/json');
}