import sanitizeHtml from 'sanitize-html';

// ---------------------------------------------------------------------------
// The HTML cleaner. Document content comes from the browser, so the server
// never trusts it. This works as an ALLOW list: only the tags, attributes and
// styles listed here are kept. Everything else is removed.
//
// It keeps everything Quill (the editor) writes:
//   - class names such as ql-align-center, ql-font-arial, ql-indent-1
//   - inline styles such as color, background-color, font-size, line-height
//   - data-list="bullet | ordered | checked | unchecked" on list items
//   - the WordOra page break (class wo-page-break + data-wo-page-break)
//   - the data of a spreadsheet (data-wo-sheet on a div with class wo-sheet)
// ---------------------------------------------------------------------------

const ALLOWED_TAGS = [
  // text blocks
  'p', 'div', 'span', 'br', 'hr', 'blockquote', 'pre', 'code',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  // text formatting
  'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del', 'ins', 'sub', 'sup',
  'mark', 'small', 'abbr', 'cite', 'q', 'kbd', 'samp', 'var',
  // lists
  'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  // links and pictures
  'a', 'img', 'figure', 'figcaption',
  // tables
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption', 'colgroup', 'col',
  // page structure that often appears in imported .html files
  'section', 'article', 'header', 'footer', 'main', 'nav', 'aside',
];

const ALLOWED_ATTRIBUTES = {
  '*': [
    'class', 'style', 'dir', 'lang', 'title', 'aria-label', 'role',
    'contenteditable', 'spellcheck',
    'data-list', 'data-checked', 'data-wo-page-break',
    'data-wo-sheet', // the data of a spreadsheet inside a document (cells, formulas, formats)
  ],
  div: ['data-wo-design'],
  a: ['href', 'name', 'target', 'rel'],
  img: ['src', 'alt', 'title', 'width', 'height', 'data-wrap'],
  ol: ['start', 'type', 'reversed'],
  li: ['value'],
  td: ['colspan', 'rowspan', 'align', 'valign'],
  th: ['colspan', 'rowspan', 'align', 'valign', 'scope'],
  col: ['span', 'width'],
  colgroup: ['span'],
  table: ['border', 'cellpadding', 'cellspacing', 'width', 'align'],
};

// A style value is allowed only if it is made of plain, safe characters and
// does not contain anything that can load or run something (url(...), expression(...)).
const SAFE_CSS_VALUE =
  /^(?!.*(?:url|expression|javascript|behavior|binding|image|@import))[\w\s#%.,()'"+\-/!]*$/i;

const ALLOWED_STYLE_PROPERTIES = [
  'color', 'background-color', 'background',
  'font-size', 'font-family', 'font-weight', 'font-style',
  'line-height', 'letter-spacing', 'word-spacing',
  'text-align', 'text-decoration', 'text-indent', 'text-transform', 'vertical-align',
  'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'list-style-type', 'width', 'height', 'max-width',
  'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
  'border-color', 'border-style', 'border-width', 'border-collapse',
];

const ALLOWED_STYLES = {
  '*': Object.fromEntries(ALLOWED_STYLE_PROPERTIES.map((name) => [name, [SAFE_CSS_VALUE]])),
};

const OPTIONS = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: ALLOWED_ATTRIBUTES,
  allowedStyles: ALLOWED_STYLES,

  // Links may only use these. javascript: and data: links are removed.
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  // Pictures pasted into the editor are stored as data: addresses, so images may use data:
  allowedSchemesByTag: { img: ['http', 'https', 'data'] },
  allowProtocolRelative: false,

  // Every link opens safely
  transformTags: {
    a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }),
  },
};

// Cleans the HTML of a document
export function sanitizeContent(html) {
  if (typeof html !== 'string' || html === '') return '';
  return sanitizeHtml(html, OPTIONS);
}

// Titles are plain text (React shows them safely), so we only remove
// control characters and extra spaces.
export function cleanTitle(title) {
  if (typeof title !== 'string') return '';
  const noControls = [...title]
    .map((ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? ' ' : ch))
    .join('');
  return noControls.replace(/\s+/g, ' ').trim();
}
