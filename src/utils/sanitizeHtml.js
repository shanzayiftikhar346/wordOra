const BLOCKED = 'script, style, iframe, object, embed, link, meta, base, form';

export function sanitizeHtml(html) {
  const parsed = new DOMParser().parseFromString(html, 'text/html');

  parsed.querySelectorAll(BLOCKED).forEach((el) => el.remove());

  parsed.body.querySelectorAll('*').forEach((el) => {
    [...el.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith('on') || value.startsWith('javascript:')) {
        el.removeAttribute(attr.name);
      }
    });
  });

  return parsed.body.innerHTML;
}