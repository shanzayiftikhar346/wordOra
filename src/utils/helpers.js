export function formatDate(iso) {
  const d = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((today - day) / 86400000);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  if (diffDays === 0) return `Today, ${time}`;
  if (diffDays === 1) return `Yesterday, ${time}`;
  return d.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

export function getInitials(name) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => (word[0] || '').toUpperCase())
      .join('') || 'U'
  );
}
export function htmlToText(html) {
  const withBreaks = (html || '').replace(
    /<\/(p|h[1-6]|li|tr|div)>|<br\s*\/?>/gi,
    '\n'
  );
  const parsed = new DOMParser().parseFromString(withBreaks, 'text/html');
  return parsed.body.textContent.replace(/\n{3,}/g, '\n\n').trim();
}

export function countWords(text) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}