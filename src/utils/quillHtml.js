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