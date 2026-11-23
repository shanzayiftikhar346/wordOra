
import { useState, useMemo, useRef, useEffect } from 'react';
import { Printer } from 'lucide-react';

import { documentStore } from '../../../../services/documentStore';
import { pageDesignStore } from '../../../../components/pageDesign/pageDesign';

import { PAPER_SIZES, printHtml } from '../../../../utils/printDocument';

import {
  MARGINS,
  SCALES,
  getPageSetup,
  paginate,
  pageCss,
  pageMarkup,
  buildPrintDocument,
  parsePageRange,
} from '../../../../utils/printPages';

import { htmlToText } from '../../../../utils/helpers';

const PREVIEW_LIMIT = 12;
const PREVIEW_WIDTH = 520;

const PREVIEW_CSS = `
:host{display:block}
.wo-frame{position:relative;margin:0 auto;overflow:hidden;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.2)}
.wo-scaled{transform-origin:top left}
.wo-label{margin:8px 0 20px;text-align:center;font:12px 'Segoe UI',Arial,sans-serif;color:#6b7280}
`;

// Shows the pages in an isolated box, so the app's own styles can't change them
function PagePreview({ pagination }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
    const { pages, w, h } = pagination;
    const s = Math.min(1, PREVIEW_WIDTH / w);

    const shown = pages
      .slice(0, PREVIEW_LIMIT)
      .map(
        (page, i) =>
          `<div class="wo-frame" style="width:${w * s}px;height:${h * s}px">
             <div class="wo-scaled" style="width:${w}px;height:${h}px;transform:scale(${s})">${pageMarkup(page, pagination, i, pages.length)}</div>
           </div>
           <div class="wo-label">Page ${i + 1} of ${pages.length}</div>`
      )
      .join('');

    const more =
      pages.length > PREVIEW_LIMIT
        ? `<div class="wo-label">… and ${pages.length - PREVIEW_LIMIT} more pages</div>`
        : '';

    shadow.innerHTML = `<style>${pageCss(pagination.design)}${PREVIEW_CSS}</style>${shown}${more}`;
  }, [pagination]);

  return <div ref={hostRef} />;
}

function PrintSection({ doc, getContent, onDocUpdate }) {
  const [setup, setSetup] = useState(() =>
    getPageSetup(doc || null)
  );

  const [content] = useState(() =>
    getContent ? getContent() : doc ? doc.content : ''
  );

  const [rangeMode, setRangeMode] = useState('all');
  const [rangeText, setRangeText] = useState('');

  const empty = htmlToText(content) === '';

  const pagination = useMemo(
    () => (empty ? null : paginate(content, setup, pageDesignStore.get())),
    [content, setup, empty]
  );

  if (!doc) {
    return (
      <div className="fb-panel">
        <h1 className="fb-title">Print</h1>
        <p className="fb-muted">No document is open.</p>
      </div>
    );
  }

  const total = pagination ? pagination.pages.length : 0;

  const rangeResult =
    rangeMode === 'custom' && rangeText.trim()
      ? parsePageRange(rangeText, total)
      : null;

  const rangeError =
    rangeResult && rangeResult.error ? rangeResult.error : '';

  const needsRange = rangeMode === 'custom' && !rangeText.trim();

  const canPrint =
    !empty && total > 0 && !rangeError && !needsRange;

  // Changing a setting also remembers it for this document
  const change = (patch) => {
    const next = { ...setup, ...patch };

    setSetup(next);

    documentStore.setPage(doc.id, next).catch(() => {});

    if (onDocUpdate) {
      onDocUpdate({ page: next });
    }
  };

  const print = () => {
    if (!canPrint) return;

    const indexes =
      rangeResult && rangeResult.pages
        ? rangeResult.pages.map((n) => n - 1)
        : pagination.pages.map((_, i) => i);

    printHtml(
      buildPrintDocument(pagination, indexes, setup, doc.title)
    );
  };

  return (
    <div className="fb-panel">
      <h1 className="fb-title">Print</h1>

      <div className="fb-print">
        <div className="fb-print-settings">
          <button
            className="fb-primary fb-print-btn"
            disabled={!canPrint}
            onClick={print}
          >
            <Printer size={18} /> Print
          </button>

          {empty ? (
            <p className="fb-muted">
              This document is empty, so there is nothing to print.
            </p>
          ) : (
            <p className="fb-muted">
              {total} {total === 1 ? 'page' : 'pages'} · {setup.paper} · {setup.orientation}
            </p>
          )}

          <div className="fb-field">
            <label htmlFor="print-pages">Pages</label>

            <select
              id="print-pages"
              className="fb-select"
              value={rangeMode}
              onChange={(e) => setRangeMode(e.target.value)}
            >
              <option value="all">All pages</option>
              <option value="custom">Custom range</option>
            </select>

            {rangeMode === 'custom' && (
              <input
                value={rangeText}
                onChange={(e) => setRangeText(e.target.value)}
                placeholder="e.g. 1-3, 5"
                aria-label="Pages to print"
              />
            )}

            {rangeError && (
              <p className="fb-error" role="alert">
                {rangeError}
              </p>
            )}
          </div>

          <div className="fb-field">
            <label htmlFor="print-orientation">Orientation</label>

            <select
              id="print-orientation"
              className="fb-select"
              value={setup.orientation}
              onChange={(e) => change({ orientation: e.target.value })}
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </div>

          <div className="fb-field">
            <label htmlFor="print-paper">Paper size</label>

            <select
              id="print-paper"
              className="fb-select"
              value={setup.paper}
              onChange={(e) => change({ paper: e.target.value })}
            >
              {Object.entries(PAPER_SIZES).map(([key, p]) => (
                <option key={key} value={key}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="fb-field">
            <label htmlFor="print-margin">Margins</label>

            <select
              id="print-margin"
              className="fb-select"
              value={setup.margin}
              onChange={(e) => change({ margin: e.target.value })}
            >
              {Object.entries(MARGINS).map(([key, m]) => (
                <option key={key} value={key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="fb-field">
            <label htmlFor="print-scale">Scale</label>

            <select
              id="print-scale"
              className="fb-select"
              value={setup.scale}
              onChange={(e) => change({ scale: Number(e.target.value) })}
            >
              {SCALES.map((s) => (
                <option key={s} value={s}>
                  {s}%
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="fb-print-preview">
          {pagination && <PagePreview pagination={pagination} />}
        </div>
      </div>
    </div>
  );
}

export default PrintSection;
