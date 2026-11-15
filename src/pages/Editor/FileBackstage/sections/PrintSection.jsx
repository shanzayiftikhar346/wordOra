import { useState } from 'react';
import { Printer } from 'lucide-react';
import { getSettings } from '../../../../services/settingsService';
import {
  PAPER_SIZES, pageSize, buildPrintHtml, printHtml,
} from '../../../../utils/printDocument';
import { htmlToText } from '../../../../utils/helpers';

const SCALE = 0.55;

function PrintSection({ doc, getContent }) {
  const defaults = getSettings();
  const [paper, setPaper] = useState(defaults.printPaper);
  const [orientation, setOrientation] = useState(defaults.printOrientation);
  const [content] = useState(() => (getContent ? getContent() : doc ? doc.content : ''));
  const [contentHeight, setContentHeight] = useState(0);

  if (!doc) {
    return (
      <div className="fb-panel">
        <h1 className="fb-title">Print</h1>
        <p className="fb-muted">No document is open.</p>
      </div>
    );
  }

  const empty = htmlToText(content) === '';
  const html = buildPrintHtml(content, { paper, orientation, title: doc.title });
  const size = pageSize(paper, orientation);
  const height = Math.max(size.h, contentHeight);

  return (
    <div className="fb-panel">
      <h1 className="fb-title">Print</h1>

      <div className="fb-print">
        <div className="fb-print-settings">
          <button
            className="fb-primary fb-print-btn"
            disabled={empty}
            onClick={() => printHtml(html)}
          >
            <Printer size={18} /> Print
          </button>
          {empty && (
            <p className="fb-muted">This document is empty, so there is nothing to print.</p>
          )}

          <div className="fb-field">
            <label htmlFor="print-paper">Paper size</label>
            <select
              id="print-paper"
              className="fb-select"
              value={paper}
              onChange={(e) => setPaper(e.target.value)}
            >
              {Object.entries(PAPER_SIZES).map(([key, p]) => (
                <option key={key} value={key}>{p.label}</option>
              ))}
            </select>
          </div>

          <div className="fb-field">
            <label>Orientation</label>
            <div className="fb-radio-row">
              <label>
                <input
                  type="radio"
                  name="print-orientation"
                  checked={orientation === 'portrait'}
                  onChange={() => setOrientation('portrait')}
                />
                Portrait
              </label>
              <label>
                <input
                  type="radio"
                  name="print-orientation"
                  checked={orientation === 'landscape'}
                  onChange={() => setOrientation('landscape')}
                />
                Landscape
              </label>
            </div>
          </div>

          <p className="fb-muted">
            Printing uses your browser's print dialog, where you choose the printer. Chrome and
            Edge apply the paper size and orientation. Safari may ignore them. Page breaks are
            decided when printing.
          </p>
        </div>

        <div className="fb-print-preview">
          <div
            className="fb-print-sheet"
            style={{ width: size.w * SCALE, height: height * SCALE }}
          >
            <iframe
              title="Print preview"
              sandbox="allow-same-origin"
              srcDoc={html}
              onLoad={(e) =>
                setContentHeight(e.target.contentDocument.body.scrollHeight)
              }
              style={{
                width: size.w,
                height,
                transform: `scale(${SCALE})`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default PrintSection;