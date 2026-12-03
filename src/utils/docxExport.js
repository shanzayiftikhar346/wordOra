import {
  Document, Packer, Paragraph, TextRun, HeadingLevel, ExternalHyperlink,
  Table, TableRow, TableCell, AlignmentType, LevelFormat, UnderlineType,
  ShadingType, BorderStyle, ImageRun,
} from 'docx';
import { getSettings, FONT_OPTIONS } from '../services/settingsService';

const HEADINGS = {
  h1: HeadingLevel.HEADING_1,
  h2: HeadingLevel.HEADING_2,
  h3: HeadingLevel.HEADING_3,
  h4: HeadingLevel.HEADING_4,
  h5: HeadingLevel.HEADING_5,
  h6: HeadingLevel.HEADING_6,
};

const ALIGNMENTS = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
  justify: AlignmentType.JUSTIFIED,
};

const BLOCK_TAGS = new Set([
  'p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'table', 'blockquote', 'pre', 'hr',
]);

// ---- pictures ----------------------------------------------------------------------------
// Word needs the picture bytes, so every <img> that holds a picture (data:image/...) is decoded
// once, before the document is built. PNG and JPEG are copied as they are; GIF / WebP are
// redrawn as PNG (first frame). A picture that cannot be read is left out - the rest of the
// document is still exported. Pictures that are only a web address (http...) are left out too:
// the browser may not be allowed to download them.

const MAX_PICTURE_WIDTH = 600; // px: the text width of an A4 page with normal margins
let pictureMap = new Map(); // <img> element -> { data, type, width, height }

function dataUrlBytes(src) {
  const match = /^data:(image\/(?:png|jpe?g|gif|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(src || '');
  if (!match) return null;
  try {
    const binary = atob(match[2].replace(/\s+/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return { mime: match[1].toLowerCase().replace('jpg', 'jpeg'), bytes };
  } catch {
    return null;
  }
}

function loadPicture(src) {
  return new Promise((resolve) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

async function readPicture(img) {
  const parsed = dataUrlBytes(img.getAttribute('src'));
  if (!parsed || parsed.bytes.length === 0) return null;

  const image = await loadPicture(img.getAttribute('src'));
  if (!image || !image.naturalWidth || !image.naturalHeight) return null;

  let { bytes } = parsed;
  let type = parsed.mime === 'image/png' ? 'png' : 'jpg';

  if (parsed.mime === 'image/gif' || parsed.mime === 'image/webp') {
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image, 0, 0);
    const again = dataUrlBytes(canvas.toDataURL('image/png'));
    if (!again) return null;
    bytes = again.bytes;
    type = 'png';
  }

  // the size chosen in the editor (width attribute); the height follows the picture's own
  // proportions so it can never be stretched
  const wanted = parseInt(img.getAttribute('width'), 10);
  let width = wanted > 0 ? wanted : image.naturalWidth;
  width = Math.max(8, Math.min(width, MAX_PICTURE_WIDTH));
  const height = Math.max(8, Math.round((image.naturalHeight * width) / image.naturalWidth));

  return { data: bytes, type, width, height };
}

async function preparePictures(root) {
  const map = new Map();
  for (const img of Array.from(root.querySelectorAll('img'))) {
    try {
      const info = await readPicture(img);
      if (info) map.set(img, info);
    } catch {
      // unreadable picture: skipped
    }
  }
  return map;
}

function pictureRun(img) {
  const info = pictureMap.get(img);
  if (!info) return null;
  return new ImageRun({
    type: info.type,
    data: info.data,
    transformation: { width: info.width, height: info.height },
  });
}

const colorContext = document.createElement('canvas').getContext('2d');

// Any CSS colour (name, rgb, hex) to a 6-digit hex string
function toHex(color) {
  if (!color) return undefined;
  colorContext.fillStyle = '#000000';
  colorContext.fillStyle = color;
  const value = colorContext.fillStyle;
  if (value.startsWith('#')) return value.slice(1).toUpperCase();
  if (/rgba\(.*,\s*0\)/.test(value)) return undefined;
  const parts = value.match(/\d+/g);
  if (!parts || parts.length < 3) return undefined;
  return parts
    .slice(0, 3)
    .map((n) => Number(n).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

// CSS font size to Word's half-points
function halfPoints(cssSize) {
  const n = parseFloat(cssSize);
  if (!n) return undefined;
  if (cssSize.endsWith('pt')) return Math.round(n * 2);
  if (cssSize.endsWith('px')) return Math.round(n * 1.5);
  return undefined;
}

function numberingConfig(reference, ordered) {
  return {
    reference,
    levels: Array.from({ length: 9 }, (_, i) => ({
      level: i,
      format: ordered ? LevelFormat.DECIMAL : LevelFormat.BULLET,
      text: ordered ? `%${i + 1}.` : ['•', '◦', '▪'][i % 3],
      alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720 * (i + 1), hanging: 360 } } },
    })),
  };
}

// Text formatting that one element adds (bold, italic, colour, ...)
function inlineStyle(el, tag) {
  const style = {};
  if (tag === 'strong' || tag === 'b') style.bold = true;
  if (tag === 'em' || tag === 'i') style.italics = true;
  if (tag === 'u') style.underline = { type: UnderlineType.SINGLE };
  if (tag === 's' || tag === 'strike' || tag === 'del') style.strike = true;
  if (tag === 'sub') style.subScript = true;
  if (tag === 'sup') style.superScript = true;
  if (tag === 'a') {
    style.color = '0563C1';
    style.underline = { type: UnderlineType.SINGLE };
  }

  const css = el.style;
  if (css) {
    if (css.fontWeight === 'bold' || Number(css.fontWeight) >= 600) style.bold = true;
    if (css.fontStyle === 'italic') style.italics = true;
    if (css.textDecoration && css.textDecoration.includes('underline')) {
      style.underline = { type: UnderlineType.SINGLE };
    }
    if (css.textDecoration && css.textDecoration.includes('line-through')) style.strike = true;

    const color = toHex(css.color);
    if (color) style.color = color;

    const background = toHex(css.backgroundColor);
    if (background) {
      style.shading = { type: ShadingType.CLEAR, fill: background, color: 'auto' };
    }

    const size = halfPoints(css.fontSize);
    if (size) style.size = size;

    if (css.fontFamily) {
      style.font = css.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    }
  }
  return style;
}

// The text runs (and links) inside a node
function runsOf(node, format = {}) {
  const out = [];
  node.childNodes.forEach((child) => {
    if (child.nodeType === 3) {
      const text = child.textContent.replace(/[\t\r\n ]+/g, ' ');
      if (text) out.push(new TextRun({ text, ...format }));
      return;
    }
    if (child.nodeType !== 1) return;

    const tag = child.tagName.toLowerCase();
    if (tag === 'br') {
      out.push(new TextRun({ break: 1 }));
      return;
    }
    if (tag === 'img') {
      const run = pictureRun(child);
      if (run) out.push(run);
      return;
    }
    if (BLOCK_TAGS.has(tag)) {
      out.push(...runsOf(child, format));
      return;
    }

    const next = { ...format, ...inlineStyle(child, tag) };
    const href = tag === 'a' ? child.getAttribute('href') : null;
    if (href && /^(https?:|mailto:)/i.test(href)) {
      out.push(new ExternalHyperlink({ link: href, children: runsOf(child, next) }));
      return;
    }
    out.push(...runsOf(child, next));
  });
  return out;
}

function leftIndent(css) {
  const value = parseFloat(css.marginLeft);
  if (!value) return undefined;
  const twips = css.marginLeft.endsWith('px') ? value * 15 : value * 240;
  return { left: Math.round(twips) };
}

function paragraphFrom(el, extra = {}) {
  const css = el.style;
  const lineHeight = parseFloat(css.lineHeight);
  const onlyBreak =
    el.children.length === 1 &&
    el.firstElementChild.tagName === 'BR' &&
    el.textContent.trim() === '';

  return new Paragraph({
    children: onlyBreak ? [] : runsOf(el),
    alignment: ALIGNMENTS[css.textAlign],
    indent: leftIndent(css),
    spacing: lineHeight ? { line: Math.round(lineHeight * 240) } : undefined,
    ...extra,
  });
}

const containsBlock = (el) =>
  Array.from(el.children).some((c) => BLOCK_TAGS.has(c.tagName.toLowerCase()));

function listOf(listEl, depth, ctx) {
  const ordered = listEl.tagName === 'OL';
  const reference = ordered ? `ordered-${ctx.counter++}` : 'bullets';
  if (ordered) ctx.numbering.push(numberingConfig(reference, true));

  const out = [];
  Array.from(listEl.children).forEach((li) => {
    if (li.tagName !== 'LI') return;

    const nested = Array.from(li.children).filter(
      (c) => c.tagName === 'UL' || c.tagName === 'OL'
    );
    const holder = li.cloneNode(true);
    holder.querySelectorAll('ul, ol').forEach((n) => n.remove());

    // The editor stores list indent as a left margin (3em per level)
    const margin = li.style.marginLeft || '';
    const indent = margin.endsWith('em') ? Math.round(parseFloat(margin) / 3) : 0;
    holder.style.marginLeft = '';
    const level = Math.min(depth + indent, 8);

    const plain = li.style.listStyleType === 'none';
    out.push(
      paragraphFrom(holder, plain ? {} : { numbering: { reference, level } })
    );
    nested.forEach((n) => out.push(...listOf(n, depth + 1, ctx)));
  });
  return out;
}

function tableOf(tableEl, ctx) {
  const rows = Array.from(tableEl.rows)
    .filter((row) => row.cells.length > 0)
    .map(
      (row) =>
        new TableRow({
          children: Array.from(row.cells).map((cell) => {
            const children = blocksOf(cell, ctx);
            return new TableCell({
              children: children.length ? children : [new Paragraph({})],
              columnSpan: cell.colSpan > 1 ? cell.colSpan : undefined,
              rowSpan: cell.rowSpan > 1 ? cell.rowSpan : undefined,
              shading:
                cell.tagName === 'TH'
                  ? { type: ShadingType.CLEAR, fill: 'EEF2F9', color: 'auto' }
                  : undefined,
            });
          }),
        })
    );

  return rows.length ? new Table({ rows }) : new Paragraph({});
}

function blocksOf(parent, ctx) {
  const out = [];
  parent.childNodes.forEach((child) => {
    if (child.nodeType === 3) {
      const text = child.textContent.replace(/\s+/g, ' ').trim();
      if (text) out.push(new Paragraph({ children: [new TextRun({ text })] }));
      return;
    }
    if (child.nodeType !== 1) return;

    const tag = child.tagName.toLowerCase();

    if (HEADINGS[tag]) {
      out.push(paragraphFrom(child, { heading: HEADINGS[tag] }));
    } else if (tag === 'ul' || tag === 'ol') {
      out.push(...listOf(child, 0, ctx));
    } else if (tag === 'table') {
      out.push(tableOf(child, ctx));
    } else if (tag === 'img') {
      const run = pictureRun(child);
      if (run) out.push(new Paragraph({ children: [run] }));
    } else if (tag === 'hr') {
      out.push(
        new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '999999', space: 1 } },
        })
      );
    } else if (tag === 'pre') {
      const lines = child.textContent.split('\n');
      out.push(
        new Paragraph({
          children: lines.map(
            (line, i) => new TextRun({ text: line, font: 'Courier New', break: i ? 1 : 0 })
          ),
        })
      );
    } else if (tag === 'blockquote') {
      out.push(paragraphFrom(child, { indent: { left: 720 } }));
    } else if (tag === 'p' || !containsBlock(child)) {
      out.push(paragraphFrom(child));
    } else {
      out.push(...blocksOf(child, ctx));
    }
  });
  return out;
}

// Builds a Word file (as a Blob) from clean HTML
export async function buildDocxBlob(html) {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const ctx = { counter: 0, numbering: [numberingConfig('bullets', false)] };
  pictureMap = await preparePictures(parsed.body);

  let children = blocksOf(parsed.body, ctx);
  if (children.length === 0) children = [new Paragraph({})];

  const { editorFont, editorFontSize } = getSettings();
  const font = FONT_OPTIONS.find((f) => f.id === editorFont);
  const size = parseFloat(editorFontSize) || 11;

  const wordDoc = new Document({
    numbering: { config: ctx.numbering },
    styles: {
      default: {
        document: {
          run: { font: font ? font.label : 'Calibri', size: Math.round(size * 2) },
        },
      },
    },
    sections: [{ properties: {}, children }],
  });

  return Packer.toBlob(wordDoc);
}