// WoImage.js — Quill's image, extended with a saved size and position:
//   width      size in px (the height follows, so a picture never distorts)
//   data-wrap  how it sits in the text: left | right | center (none = inline)
//
// How it is saved: the picture's DOM node carries width / data-wrap attributes, so they are in
// the saved HTML. When a document is opened Quill rebuilds the picture from value(node), which
// now returns { src, width, wrap, alt } (or just the src for a plain picture) and create()
// puts the attributes back. That is how size and position survive save / autosave / reopen.
// Imported by Editor.jsx BEFORE the editor is created.
import Quill from 'quill';

const Image = Quill.import('formats/image');
export const WRAPS = ['left', 'right', 'center'];
const ATTRS = ['alt', 'width', 'height', 'data-wrap'];

class WoImage extends Image {
  static create(value) {
    const isObject = value && typeof value === 'object';
    const node = super.create(isObject ? value.src : value);

    if (isObject) {
      if (value.alt) node.setAttribute('alt', value.alt);
      const w = parseInt(value.width, 10);
      if (w > 0) node.setAttribute('width', String(w));
      if (WRAPS.includes(value.wrap)) node.setAttribute('data-wrap', value.wrap);
    }
    return node;
  }

  static value(node) {
    const src = node.getAttribute('src');
    const width = node.getAttribute('width');
    const wrap = node.getAttribute('data-wrap');
    const alt = node.getAttribute('alt');
    if (!width && !wrap && !alt) return src;
    const out = { src };
    if (alt) out.alt = alt;
    if (width) out.width = width;
    if (wrap) out.wrap = wrap;
    return out;
  }

  // Size / position are part of the picture's value (not a text format)
  static formats() {
    return {};
  }

  format(name, value) {
    if (ATTRS.includes(name)) {
      if (name === 'data-wrap' && value && !WRAPS.includes(value)) value = false;
      if (value) this.domNode.setAttribute(name, value);
      else this.domNode.removeAttribute(name);
    } else {
      super.format(name, value);
    }
  }
}

Quill.register({ 'formats/image': WoImage }, true);
export default WoImage;
