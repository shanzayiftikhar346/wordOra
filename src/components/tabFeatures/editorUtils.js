// editorUtils.js — small helpers shared by the Layout / References / Mailings / Review tabs.

export const keep = (e) => e.preventDefault(); // keep the editor selection when a menu item is pressed

export function newId(prefix = 'id') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Plain text of the document where EVERY embed counts as one character (U+FFFC),
// so an offset in this string is exactly a Quill index. (quill.getText() drops embeds.)
export function docText(quill) {
  return quill
    .getContents()
    .ops.map((op) => (typeof op.insert === 'string' ? op.insert : '￼'))
    .join('');
}

// Lines whose block carries a class attributor value, e.g. prefix 'wo-toc' -> class 'wo-toc-3p'.
export function lineClassValue(line, prefix) {
  const list = line.domNode.classList;
  for (let i = 0; i < list.length; i++) {
    if (list[i].startsWith(prefix + '-')) return list[i].slice(prefix.length + 1);
  }
  return null;
}

export function getLinesWith(quill, prefix) {
  return quill
    .getLines()
    .map((line) => ({ line, value: lineClassValue(line, prefix) }))
    .filter((x) => x.value !== null)
    .map((x) => ({ ...x, index: quill.getIndex(x.line), length: x.line.length() }));
}

// Runs of text that carry an inline attribute (comment / track), adjacent equal runs merged.
export function listRuns(quill, attr) {
  const runs = [];
  let idx = 0;
  quill.getContents().ops.forEach((op) => {
    const len = typeof op.insert === 'string' ? op.insert.length : 1;
    const value = op.attributes && op.attributes[attr];
    if (value) {
      const last = runs[runs.length - 1];
      if (last && last.value === value && last.index + last.length === idx) last.length += len;
      else runs.push({ value, index: idx, length: len });
    }
    idx += len;
  });
  return runs;
}

export function download(name, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFileText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsText(file);
  });
}

export function openExternal(url) {
  window.open(url, '_blank', 'noopener,noreferrer');
}

// Insert text at an index and keep the caret after it.
export function insertTextAt(quill, index, text, formats) {
  quill.insertText(index, text, formats || {}, 'user');
  return index + text.length;
}
