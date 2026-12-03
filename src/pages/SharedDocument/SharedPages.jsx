import { useEffect, useMemo, useRef, useState } from 'react';
import { pageCss, pageMarkup } from '../../utils/printPages';
import { MAX_PAGES } from './sharedPagesUtils';

// A read-only, paged view of a shared document.
const FRAME_CSS = `
:host{display:block}
.sp-frame{position:relative;margin:0 auto 18px;overflow:hidden;background:#fff;box-shadow:0 2px 12px rgba(30,40,70,.12)}
.sp-scaled{transform-origin:top left}
`;

function SharedPages({ pagination }) {
  const hostRef = useRef(null);
  const [available, setAvailable] = useState(794);

  // Scale the pages down on narrow screens.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const measure = () => setAvailable(host.clientWidth || 794);
    measure();

    if (typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(measure);
    observer.observe(host);

    return () => observer.disconnect();
  }, []);

  const markup = useMemo(() => {
    const { pages, w, h } = pagination;
    const s = Math.min(1, available / w);
    const shown = pages.slice(0, MAX_PAGES);

    const frames = shown
      .map(
        (p, i) =>
          `<div class="sp-frame" data-page="${i + 1}" style="width:${w * s}px;height:${h * s}px">` +
          `<div class="sp-scaled" style="width:${w}px;height:${h}px;transform:scale(${s})">` +
          `${pageMarkup(p, pagination, i, pages.length)}</div></div>`
      )
      .join('');

    const more =
      pages.length > MAX_PAGES
        ? `<p style="text-align:center;font:13px Arial,sans-serif;color:#6b7280">… and ${pages.length - MAX_PAGES} more pages</p>`
        : '';

    return `<style>${pageCss(pagination.design)}${FRAME_CSS}</style>${frames}${more}`;
  }, [pagination, available]);

  // Keep the shared document pages isolated from the site's CSS.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
    const template = document.createElement('template');

    template.innerHTML = markup;
    shadow.replaceChildren(template.content.cloneNode(true));
  }, [markup]);

  return <div ref={hostRef} className="sd-pages" />;
}

export default SharedPages;