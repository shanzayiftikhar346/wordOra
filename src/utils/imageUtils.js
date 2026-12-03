// imageUtils.js — shared picture helpers (Insert > Pictures, pasted pictures, Browse).

export const MAX_IMAGE_WIDTH = 1200; // stored pixels: keeps the saved document small
export const MAX_IMAGE_CHARS = 900000;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

export function loadImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => { URL.revokeObjectURL(objectUrl); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('Could not read the picture.')); };
    img.src = objectUrl;
  });
}

// Shrinks a picture file to a data URL that fits comfortably inside the document.
// GIFs are kept as they are (so animation survives) unless they are too large.
export async function compressImage(file) {
  if (file.type === 'image/gif' && file.size < 600000) {
    const raw = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read the picture.'));
      reader.readAsDataURL(file);
    });
    const probe = await loadImage(file);
    return { src: raw, width: probe.naturalWidth, height: probe.naturalHeight };
  }

  const img = await loadImage(file);
  const keepPng = file.type === 'image/png' || file.type === 'image/webp';
  let width = Math.min(img.naturalWidth, MAX_IMAGE_WIDTH);
  let height = 1;
  let src = '';

  for (let attempt = 0; attempt < 6; attempt++) {
    height = Math.max(1, Math.round((img.naturalHeight * width) / img.naturalWidth));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const asPng = keepPng && attempt < 2;
    if (!asPng) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);
    src = canvas.toDataURL(asPng ? 'image/png' : 'image/jpeg', 0.85);
    if (src.length <= MAX_IMAGE_CHARS || width <= 200) break;
    width = Math.round(width * 0.8);
  }
  return { src, width, height };
}

// The width (px) available for content inside the editor page
export function contentWidth(quill) {
  const root = quill.root;
  const cs = getComputedStyle(root);
  return Math.max(100, root.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0));
}

// A sensible first size: never wider than ~70% of the page text area, never above 480px
export function initialWidth(quill, naturalWidth) {
  return Math.round(Math.max(40, Math.min(naturalWidth || 320, contentWidth(quill) * 0.7, 480)));
}

// Validates, compresses and inserts a picture file at the cursor. Returns true when inserted.
export async function insertPictureFile(quill, file) {
  if (!file || !quill) return false;
  if (!IMAGE_TYPES.includes(file.type)) {
    throw new Error('Please choose a PNG, JPG, GIF or WebP picture.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('This picture is larger than 10 MB. Please choose a smaller one.');
  }
  const { src, width } = await compressImage(file);
  insertPictureSrc(quill, src, width);
  return true;
}

// Inserts a picture from a data URL with a sensible size
export function insertPictureSrc(quill, src, naturalWidth) {
  const range = quill.getSelection(true);
  if (range.length > 0) quill.deleteText(range.index, range.length, 'user');
  quill.insertEmbed(range.index, 'image', { src, width: initialWidth(quill, naturalWidth) }, 'user');
  quill.setSelection(range.index + 1, 0, 'silent');
}

// Pictures that already exist in the user's documents (for Insert > Pictures > Browse)
export function collectDocumentPictures(docs, limit = 60) {
  const seen = new Set();
  const out = [];
  docs.forEach((doc) => {
    if (!doc || typeof doc.content !== 'string') return;
    const parsed = new DOMParser().parseFromString(doc.content, 'text/html');
    parsed.querySelectorAll('img').forEach((img) => {
      const src = img.getAttribute('src') || '';
      if (!/^data:image\/(png|jpeg|gif|webp);/i.test(src)) return;
      const key = src.length + ':' + src.slice(-64);
      if (seen.has(key) || out.length >= limit) return;
      seen.add(key);
      out.push({ src, doc: doc.title || 'Untitled', width: Number(img.getAttribute('width')) || 0 });
    });
  });
  return out;
}
