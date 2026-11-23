// designTheme.js — themes, color palettes, font pairs, document formatting (style sets) and
// paragraph spacing for the Design tab.
//
// Nothing here edits the text itself. A design is a small set of ids saved with the document;
// designCss() turns them into CSS that is applied to the page (and to the print pages), so
//   * text you formatted yourself (font, size, color) is never overwritten, and
//   * switching back to "Office" restores the original look exactly.
import { applyEditorDefaults } from '../../services/settingsService';

/* ---------------- color palettes ---------------- */
// h1 / h2 / h3 = heading colors, link = hyperlinks, swatches = the preview strip

export const COLOR_SETS = [
  { id: 'default', label: 'Office', swatches: ['#252b3b', '#0646b5', '#2b579a', '#7b8091'] },
  { id: 'blue', label: 'Blue', h1: '#1f3864', h2: '#2e75b6', h3: '#2e75b6', link: '#2e75b6', swatches: ['#1f3864', '#2e75b6', '#5b9bd5', '#9dc3e6'] },
  { id: 'teal', label: 'Teal', h1: '#0b4f5c', h2: '#13848f', h3: '#13848f', link: '#13848f', swatches: ['#0b4f5c', '#13848f', '#2bb3b8', '#8ad6d8'] },
  { id: 'green', label: 'Green', h1: '#1b4d2b', h2: '#2e7d32', h3: '#4f9a52', link: '#2e7d32', swatches: ['#1b4d2b', '#2e7d32', '#66a96a', '#b5d9b7'] },
  { id: 'warm', label: 'Warm Orange', h1: '#7f2a0c', h2: '#c0502d', h3: '#e36c09', link: '#c0502d', swatches: ['#7f2a0c', '#c0502d', '#e36c09', '#f4b183'] },
  { id: 'crimson', label: 'Crimson', h1: '#6b0f1f', h2: '#b3123a', h3: '#d34a6b', link: '#b3123a', swatches: ['#6b0f1f', '#b3123a', '#d34a6b', '#eba3b5'] },
  { id: 'violet', label: 'Violet', h1: '#3f2a73', h2: '#6a43b0', h3: '#8a63cf', link: '#6a43b0', swatches: ['#3f2a73', '#6a43b0', '#8a63cf', '#c7b3ea'] },
  { id: 'gray', label: 'Grayscale', h1: '#1a1a1a', h2: '#404040', h3: '#595959', link: '#404040', swatches: ['#1a1a1a', '#404040', '#7f7f7f', '#bfbfbf'] }
];

/* ---------------- font pairs ---------------- */

const ARIAL = "Arial, Helvetica, sans-serif";
const TIMES = "'Times New Roman', Times, serif";
const GEORGIA = "Georgia, 'Times New Roman', serif";
const VERDANA = "Verdana, Geneva, sans-serif";
const TREBUCHET = "'Trebuchet MS', Arial, sans-serif";
const PALATINO = "'Palatino Linotype', Palatino, Georgia, serif";
const TAHOMA = "Tahoma, Verdana, sans-serif";
const COURIER = "'Courier New', Courier, monospace";

export const FONT_SETS = [
  { id: 'default', label: 'Office (current fonts)', heading: '', body: '', sample: ['Arial', 'Arial'] },
  { id: 'arial-times', label: 'Arial / Times New Roman', heading: ARIAL, body: TIMES, sample: ['Arial', 'Times New Roman'] },
  { id: 'georgia-verdana', label: 'Georgia / Verdana', heading: GEORGIA, body: VERDANA, sample: ['Georgia', 'Verdana'] },
  { id: 'times-arial', label: 'Times New Roman / Arial', heading: TIMES, body: ARIAL, sample: ['Times New Roman', 'Arial'] },
  { id: 'trebuchet-georgia', label: 'Trebuchet MS / Georgia', heading: TREBUCHET, body: GEORGIA, sample: ['Trebuchet MS', 'Georgia'] },
  { id: 'palatino-tahoma', label: 'Palatino / Tahoma', heading: PALATINO, body: TAHOMA, sample: ['Palatino', 'Tahoma'] },
  { id: 'verdana-times', label: 'Verdana / Times New Roman', heading: VERDANA, body: TIMES, sample: ['Verdana', 'Times New Roman'] },
  { id: 'georgia-all', label: 'Georgia / Georgia', heading: GEORGIA, body: GEORGIA, sample: ['Georgia', 'Georgia'] },
  { id: 'courier-arial', label: 'Courier New / Arial', heading: COURIER, body: ARIAL, sample: ['Courier New', 'Arial'] }
];

/* ---------------- document formatting (heading + paragraph styles) ---------------- */
// `css(S)` returns the rules for the heading / paragraph styles under the selector S.
// Colors come from --wd-h1 / --wd-h2 / --wd-h3 (set by the palette), with a fallback.

const H1 = 'var(--wd-h1, #252b3b)';
const H2 = 'var(--wd-h2, #252b3b)';
const H3 = 'var(--wd-h3, #252b3b)';

export const STYLE_SETS = [
  { id: 'default', label: 'Default', hint: 'The original WordOra look', css: () => '' },
  {
    id: 'modern',
    label: 'Modern',
    hint: 'Bold left-aligned headings',
    css: (S) => `
${S} h1{font-size:2.3em;font-weight:800;color:${H1};margin-bottom:.3em}
${S} h2{font-size:1.6em;font-weight:700;color:${H2};margin-bottom:.25em}
${S} h3{font-size:1.25em;font-weight:600;color:${H3}}
${S} > p{margin-bottom:6pt}`
  },
  {
    id: 'elegant',
    label: 'Elegant',
    hint: 'Centered, spaced capitals',
    css: (S) => `
${S} h1{font-size:2.1em;font-weight:400;text-align:center;text-transform:uppercase;letter-spacing:.12em;color:${H1};padding-bottom:.35em;border-bottom:1px solid ${H2};margin-bottom:.5em}
${S} h2{font-size:1.45em;font-weight:400;text-align:center;letter-spacing:.06em;color:${H2}}
${S} h3{font-size:1.15em;font-weight:600;font-style:italic;color:${H3}}
${S} > p{margin-bottom:8pt}`
  },
  {
    id: 'classic',
    label: 'Classic',
    hint: 'Serif, justified paragraphs',
    css: (S) => `
${S} h1{font-size:2em;font-weight:700;font-variant:small-caps;text-align:center;color:${H1}}
${S} h2{font-size:1.45em;font-weight:700;font-style:italic;color:${H2}}
${S} h3{font-size:1.15em;font-weight:700;color:${H3}}
${S} > p{text-align:justify;margin-bottom:8pt}`
  },
  {
    id: 'centered',
    label: 'Centered',
    hint: 'All headings centered',
    css: (S) => `
${S} h1,${S} h2,${S} h3{text-align:center}
${S} h1{font-size:2.2em;color:${H1}}
${S} h2{font-size:1.5em;color:${H2}}
${S} h3{font-size:1.2em;color:${H3}}
${S} > p{margin-bottom:6pt}`
  },
  {
    id: 'shaded',
    label: 'Shaded',
    hint: 'Headings on a colored bar',
    css: (S) => `
${S} h1{font-size:2em;font-weight:700;color:#fff;background:${H1};padding:.25em .5em;border-radius:3px}
${S} h2{font-size:1.45em;font-weight:700;color:${H2};border-left:.25em solid ${H2};padding-left:.45em}
${S} h3{font-size:1.15em;font-weight:700;color:${H3}}
${S} > p{margin-bottom:6pt}`
  },
  {
    id: 'bold',
    label: 'Bold',
    hint: 'Large heavy headings',
    css: (S) => `
${S} h1{font-size:2.7em;font-weight:900;text-transform:uppercase;color:${H1};line-height:1.1}
${S} h2{font-size:1.8em;font-weight:800;color:${H2}}
${S} h3{font-size:1.3em;font-weight:700;color:${H3}}
${S} > p{margin-bottom:6pt}`
  },
  {
    id: 'minimal',
    label: 'Minimal',
    hint: 'Light and quiet',
    css: (S) => `
${S} h1{font-size:1.9em;font-weight:300;color:${H1}}
${S} h2{font-size:1.3em;font-weight:400;color:${H2}}
${S} h3{font-size:1.1em;font-weight:600;color:${H3}}
${S} > p{margin-bottom:4pt}`
  },
  {
    id: 'compact',
    label: 'Compact',
    hint: 'Smaller headings, tight text',
    css: (S) => `
${S} h1{font-size:1.6em;font-weight:700;color:${H1}}
${S} h2{font-size:1.3em;font-weight:700;color:${H2}}
${S} h3{font-size:1.1em;font-weight:700;color:${H3}}
${S} > p, ${S} li{line-height:1.3}
${S} > p{margin-bottom:2pt}`
  }
];

/* ---------------- paragraph spacing ---------------- */
// line = line height, after = space after each paragraph (pt)

export const SPACINGS = [
  { id: 'default', label: 'Default', line: null, after: null },
  { id: 'compact', label: 'Compact', line: 1.15, after: 0 },
  { id: 'tight', label: 'Tight', line: 1.15, after: 4 },
  { id: 'open', label: 'Open', line: 1.3, after: 8 },
  { id: 'relaxed', label: 'Relaxed', line: 1.5, after: 10 },
  { id: 'double', label: 'Double', line: 2, after: 10 }
];

/* ---------------- themes = a color palette + a font pair + a style set ---------------- */

export const THEMES = [
  { id: 'default', label: 'Office', colors: 'default', fonts: 'default', style: 'default' },
  { id: 'professional', label: 'Professional', colors: 'blue', fonts: 'arial-times', style: 'modern' },
  { id: 'elegant', label: 'Elegant', colors: 'violet', fonts: 'georgia-verdana', style: 'elegant' },
  { id: 'academic', label: 'Academic', colors: 'crimson', fonts: 'times-arial', style: 'classic' },
  { id: 'fresh', label: 'Fresh', colors: 'teal', fonts: 'trebuchet-georgia', style: 'modern' },
  { id: 'nature', label: 'Nature', colors: 'green', fonts: 'georgia-all', style: 'centered' },
  { id: 'impact', label: 'Impact', colors: 'warm', fonts: 'verdana-times', style: 'bold' },
  { id: 'corporate', label: 'Corporate', colors: 'gray', fonts: 'palatino-tahoma', style: 'shaded' },
  { id: 'minimal', label: 'Minimal', colors: 'gray', fonts: 'courier-arial', style: 'minimal' }
];

export const byId = (list, id) => list.find((x) => x.id === id) || list[0];

// The theme that matches the current palette + fonts + style (or '' if you mixed your own)
export function activeThemeId(design) {
  const hit = THEMES.find(
    (t) => t.colors === design.colors && t.fonts === design.fonts && t.style === design.style
  );
  return hit ? hit.id : '';
}

/* ---------------- CSS ---------------- */

// S = the selector the rules apply under, e.g. '.document-page .ql-editor' or '.wo-body'
export function designCss(design, S) {
  const colors = byId(COLOR_SETS, design.colors);
  const fonts = byId(FONT_SETS, design.fonts);
  const style = byId(STYLE_SETS, design.style);
  const spacing = byId(SPACINGS, design.spacing);
  const out = [];

  if (colors.id !== 'default') {
    out.push(`${S}{--wd-h1:${colors.h1};--wd-h2:${colors.h2};--wd-h3:${colors.h3};--wd-link:${colors.link}}`);
    out.push(`${S} h1{color:var(--wd-h1)}${S} h2{color:var(--wd-h2)}${S} h3,${S} h4,${S} h5,${S} h6{color:var(--wd-h3)}`);
    out.push(`${S} a{color:var(--wd-link)}`);
    out.push(`${S} blockquote{border-left-color:var(--wd-h2)}`);
    out.push(`${S} td,${S} th{border-color:var(--wd-h3)}`);
    out.push(`${S} .wo-sa-box{background:var(--wd-h2)}${S} .wo-sa-arrow{color:var(--wd-h2)}`);
    out.push(`${S} .wo-shape svg{fill:var(--wd-h2);stroke:var(--wd-h2)}`);
  }

  if (fonts.id !== 'default') {
    out.push(`${S}{font-family:${fonts.body}}`);
    out.push(`${S} h1,${S} h2,${S} h3,${S} h4,${S} h5,${S} h6{font-family:${fonts.heading}}`);
  }

  out.push(style.css(S));

  if (spacing.line !== null) {
    out.push(`${S} > p,${S} li,${S} td{line-height:${spacing.line}}`);
    out.push(`${S} > p{margin-bottom:${spacing.after}pt}`);
  }

  return out.filter(Boolean).join('\n');
}

const STYLE_TAG_ID = 'wo-design-css';

// Puts the design on the live editor. Called whenever the design changes or a document loads.
export function applyDesignToEditor(quill, design) {
  if (!quill) return;

  let tag = document.getElementById(STYLE_TAG_ID);
  if (!tag) {
    tag = document.createElement('style');
    tag.id = STYLE_TAG_ID;
    document.head.appendChild(tag);
  }
  tag.textContent = designCss(design, '.document-page .ql-editor');

  // The editor's default font is an inline style (Settings page). A theme font replaces it;
  // "Office" gives the Settings font back.
  const fonts = byId(FONT_SETS, design.fonts);
  if (fonts.id === 'default') {
    applyEditorDefaults(quill);
  } else {
    quill.root.style.fontFamily = fonts.body;
  }
}

// Only the parts that change how the TEXT looks (so page color etc. do not re-run this)
export const appearanceKey = (d) => [d.colors, d.fonts, d.style, d.spacing].join('|');
