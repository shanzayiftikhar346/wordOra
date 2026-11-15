// Cleans Quill's HTML before it is stored: removes the page-gap margins
// the editor adds while laying out pages, and Quill's temporary cursor marker.
export function cleanQuillHtml(html) {
  const parsed = new DOMParser().parseFromString(html, 'text/html');

  parsed.body.querySelectorAll('.ql-cursor').forEach((el) => el.remove());

  parsed.body.querySelectorAll('[style]').forEach((el) => {
    el.style.removeProperty('margin-top');
    if (!el.getAttribute('style')?.trim()) el.removeAttribute('style');
  });

  return parsed.body.innerHTML;
}
const ALIGN = {
  'ql-align-center': 'center',
  'ql-align-right': 'right',
  'ql-align-justify': 'justify',
};

const FONTS = {
  'ql-font-arial': 'Arial, sans-serif',
  'ql-font-times-new-roman': "'Times New Roman', serif",
  'ql-font-georgia': 'Georgia, serif',
  'ql-font-verdana': 'Verdana, sans-serif',
};

// Turns Quill's HTML into plain, standard HTML (real bullet lists and inline
// styles instead of Quill classes) so Word, print and web pages look right.
export function toExportHtml(html) {
  const parsed = new DOMParser().parseFromString(html || '', 'text/html');
  const body = parsed.body;

  body.querySelectorAll('ol').forEach((ol) => {
    const items = Array.from(ol.children).filter((el) => el.tagName === 'LI');
    if (!items.some((li) => li.hasAttribute('data-list'))) return;

    const fragment = parsed.createDocumentFragment();
    let list = null;
    let listTag = '';

    items.forEach((li) => {
      const kind = li.getAttribute('data-list');
      const tag = kind === 'ordered' ? 'ol' : 'ul';
      if (tag !== listTag) {
        list = parsed.createElement(tag);
        fragment.appendChild(list);
        listTag = tag;
      }
      li.querySelectorAll('.ql-ui').forEach((el) => el.remove());
      if (kind === 'checked' || kind === 'unchecked') {
        li.insertBefore(
          parsed.createTextNode(kind === 'checked' ? '☑ ' : '☐ '),
          li.firstChild
        );
        li.style.listStyleType = 'none';
      }
      li.removeAttribute('data-list');
      list.appendChild(li);
    });

    ol.replaceWith(fragment);
  });

  body.querySelectorAll('*').forEach((el) => {
    el.classList.forEach((cls) => {
      if (ALIGN[cls]) {
        el.style.textAlign = ALIGN[cls];
      } else if (FONTS[cls]) {
        el.style.fontFamily = FONTS[cls];
      } else if (cls.startsWith('ql-indent-')) {
        el.style.marginLeft = `${Number(cls.replace('ql-indent-', '')) * 3}em`;
      }
    });
    el.removeAttribute('class');
  });

  return body.innerHTML;
}