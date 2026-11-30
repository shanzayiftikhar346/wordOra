// docxImport.js — opens a Microsoft Word (.docx) file as HTML for a NEW WordOra document.
//
// How it works:
//   1. The file is checked (size, and that it really is a .docx / zip file).
//   2. Mammoth.js turns the .docx into simple HTML (headings, lists, tables, links, pictures).
//   3. Pictures are shrunk with the same helper Insert > Pictures uses, so the saved
//      document stays small. Pictures that cannot be used are skipped and reported.
//   4. The HTML is cleaned with the app's own sanitizeHtml().
//
// This file never saves anything and never touches the open document. The caller
// (File > Open > Import from computer) saves the result as a NEW document.
//
// Mammoth is loaded only when a .docx is imported (dynamic import), so the rest of the
// app does not get bigger. For tests, `mammoth` and `compress` can be passed in.

import { sanitizeHtml } from './sanitizeHtml';

export const DOCX_MAX_BYTES = 15 * 1024 * 1024; // the .docx file itself
export const IMAGE_BUDGET_ACCOUNT = 12000000; // characters of picture data kept (server accepts 20 MB)
export const IMAGE_BUDGET_GUEST = 2000000; // browser storage is small, so guests get less
export const MAX_IMPORT_IMAGE_WIDTH = 600; // display width (px) of an imported picture

const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const SKIP_SRC = 'about:blank#wo-skip'; // marks a picture that could not be used

// An error whose text can be shown to the person as it is
export class DocxImportError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DocxImportError';
  }
}

export async function loadMammoth() {
  const mod = await import('mammoth/mammoth.browser');
  return mod.default || mod;
}

// Reads the first bytes: a .docx is a zip file, which starts with "PK"
function looksLikeZip(buffer) {
  const bytes = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
  return bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
}

// Starts with the OLE signature: an old .doc, or a password-protected Word file
function looksLikeOle(buffer) {
  const sig = [0xd0, 0xcf, 0x11, 0xe0];
  const bytes = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
  return bytes.length === 4 && sig.every((b, i) => bytes[i] === b);
}

async function defaultCompress(file) {
  const { compressImage } = await import('./imageUtils');
  return compressImage(file);
}

// Converts a .docx File to cleaned HTML.
//   options.maxImageChars  how much picture data may be kept in total
//   options.mammoth        (tests) a replacement for the Mammoth library
//   options.compress       (tests) a replacement for the picture shrinker
// Returns { html, warnings: string[], stats: { pictures, skippedPictures } }
// Throws DocxImportError with a message that can be shown to the person.
export async function convertDocx(file, options = {}) {
  const maxImageChars = options.maxImageChars ?? IMAGE_BUDGET_ACCOUNT;
  const compress = options.compress || defaultCompress;

  if (!file || file.size === 0) throw new DocxImportError('This file is empty.');
  if (file.size > DOCX_MAX_BYTES) {
    throw new DocxImportError(
      `This file is larger than ${Math.round(DOCX_MAX_BYTES / 1024 / 1024)} MB.`
    );
  }

  let buffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new DocxImportError('Could not read this file. Please try another one.');
  }

  if (looksLikeOle(buffer)) {
    throw new DocxImportError(
      'This looks like an old .doc file or a password-protected document. ' +
        'In Word, remove the password or use File > Save As > Word Document (.docx), then try again.'
    );
  }
  if (!looksLikeZip(buffer)) {
    throw new DocxImportError('This file is not a valid .docx document.');
  }

  let mammoth = options.mammoth;
  if (!mammoth) {
    try {
      mammoth = await loadMammoth();
    } catch {
      throw new DocxImportError('Word import is not available right now. Please try again later.');
    }
  }

  const stats = { pictures: 0, skippedPictures: 0 };
  let used = 0;
  const skipReasons = new Set();

  const convertImage = mammoth.images.imgElement(async (image) => {
    const type = String(image.contentType || '').toLowerCase();
    if (!PICTURE_TYPES.includes(type)) {
      stats.skippedPictures += 1;
      skipReasons.add('unsupported');
      return { src: SKIP_SRC };
    }
    try {
      const data = await image.readAsArrayBuffer();
      const picture = new Blob([data], { type });
      const shrunk = await compress(picture);
      if (!shrunk || !shrunk.src) throw new Error('empty');
      if (used + shrunk.src.length > maxImageChars) {
        stats.skippedPictures += 1;
        skipReasons.add('size');
        return { src: SKIP_SRC };
      }
      used += shrunk.src.length;
      stats.pictures += 1;
      const attrs = { src: shrunk.src };
      if (shrunk.width) attrs.width = String(Math.min(shrunk.width, MAX_IMPORT_IMAGE_WIDTH));
      if (image.altText) attrs.alt = image.altText;
      return attrs;
    } catch {
      stats.skippedPictures += 1;
      skipReasons.add('broken');
      return { src: SKIP_SRC };
    }
  });

  let result;
  try {
    result = await mammoth.convertToHtml(
      { arrayBuffer: buffer },
      {
        convertImage,
        // Word underline is ignored by default; keep it
        styleMap: ['u => u'],
      }
    );
  } catch {
    throw new DocxImportError(
      'Could not read this Word document. It may be damaged. Try opening and re-saving it in Word.'
    );
  }

  const html = cleanImportedHtml(result && result.value ? result.value : '');
  if (!html.replace(/<[^>]*>/g, '').trim() && !/<img\b/i.test(html)) {
    throw new DocxImportError('This document has no readable content.');
  }

  const warnings = [];
  if (stats.skippedPictures > 0) {
    const n = stats.skippedPictures;
    const why = [];
    if (skipReasons.has('unsupported')) why.push('a picture type WordOra cannot show');
    if (skipReasons.has('size')) why.push('too much picture data for one document');
    if (skipReasons.has('broken')) why.push('a picture that could not be read');
    warnings.push(`${n} picture${n === 1 ? ' was' : 's were'} left out (${why.join(', ')}).`);
  }

  return { html, warnings, stats };
}

// Removes skipped pictures, keeps empty paragraphs as blank lines, cleans the HTML
export function cleanImportedHtml(rawHtml) {
  const safe = sanitizeHtml(rawHtml);
  const doc = new DOMParser().parseFromString(safe, 'text/html');

  doc.body.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') || '';
    if (src === SKIP_SRC || !src) img.remove();
  });

  // A paragraph that only held a skipped picture is now empty: leave a blank line
  doc.body.querySelectorAll('p').forEach((p) => {
    if (!p.textContent.trim() && !p.querySelector('img, br')) p.innerHTML = '<br>';
  });

  return doc.body.innerHTML;
}
