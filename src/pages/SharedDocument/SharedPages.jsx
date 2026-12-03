import { useEffect, useMemo, useRef, useState } from 'react';
import { getPageSetup, paginate, pageCss, pageMarkup } from '../../utils/printPages';
import { normalizeDesign } from '../../components/pageDesign/pageDesign';

// A read-only, paged view of a shared document: the same A4 pages as Print preview, so the
// header, footer, page numbers, watermark, page color and page border of the owner show up.
// It uses the print page engine (printPages.js) and changes nothing about permissions or APIs.

const MAX_PAGES = 150;

const FRAME_CSS = `
:host{display:block}
.sp-frame{position:relative;margin:0 auto 18px;overflow:hidden;background:#fff;box-shadow:0 2px 12px rgba(30,40,70,.12)}
.sp-scaled{transform-origin:top left}
`;

// Builds the pages, or null if this document cannot be paged (the caller then shows the plain view)
export function buildSharedPages(html, design, page) {
  try {
    const pagination = paginate(html, getPageSetup({ page }), normalizeDesign(design));
    return pagination && pagination.pages.length ? pagination : null;
  } catch (error) {
    console.error('Could not lay out the shared document in pages', error);
    return null;
  }
}

function SharedPages({ pagination }) {
  const hostRef = useRef(null);
  const [available, setAvailable] = useState(794);

  // scale the pages down on narrow screens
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

  // an isolated box, so the site's own styles cannot change the pages
  useEffect(() => {
    const host = hostRef.current;
    const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
    shadow.innerHTML = markup;
  }, [markup]);

  return <div ref={hostRef} className="sd-pages" />;
}

export default SharedPages;
