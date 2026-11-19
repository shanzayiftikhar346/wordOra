import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

// Must match PAGE_HEIGHT and PAGE_GAP in Editor.jsx
const PAGE_HEIGHT = 1123;
const PAGE_GAP = 24;

const INLINE_KEYS = ['bold', 'italic', 'underline', 'strike', 'color', 'background', 'size', 'font', 'script', 'link'];

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Keep the text selection inside the document when a button is clicked
const keep = (e) => e.preventDefault();

// Highlighting every match uses the browser's CSS Highlight API: it paints over the text
// without changing the document. Older browsers simply skip the painting.
const supportsHighlights =
  typeof CSS !== 'undefined' && !!CSS.highlights && typeof window.Highlight !== 'undefined';

const clearHighlights = () => {
  if (!supportsHighlights) return;
  CSS.highlights.delete('wo-find');
  CSS.highlights.delete('wo-find-current');
};

// The document text with one placeholder character for every picture or other embed.
// quill.getText() leaves embeds out, which would shift every position after a picture.
const getDocText = (quill) =>
  quill.getContents().ops.map((op) => (typeof op.insert === 'string' ? op.insert : '\uFFFC')).join('');

function FindReplaceDialog({ quill, tab, onTabChange, onClose }) {

  // Start with the selected text, if there is a short one
  const [findText, setFindText] = useState(() => {
    if (!quill) return '';
    const range = quill.getSelection();
    if (!range || range.length === 0 || range.length > 80) return '';
    const text = quill.getText(range.index, range.length);
    return text.includes('\n') ? '' : text;
  });
  const [replaceText, setReplaceText] = useState('');
  const [pageNumber, setPageNumber] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [message, setMessage] = useState('');
  const [stats, setStats] = useState({ total: 0, current: 0 });   // matches in the document, and which one is selected
  const [position, setPosition] = useState(() => ({
    x: Math.max(16, (window.innerWidth - 600) / 2),
    y: 120
  }));

  const matchRef = useRef(null);      // the match we selected last: { index, length }
  const findInputRef = useRef(null);

  // Focus the Find box when the dialog opens or the tab changes
  useEffect(() => {
    if (tab !== 'goto' && findInputRef.current) findInputRef.current.focus();
  }, [tab]);

  // Esc closes the dialog
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Drag the dialog by its title bar
  const startDrag = (e) => {
    if (e.target.closest('button')) return;
    const offsetX = e.clientX - position.x;
    const offsetY = e.clientY - position.y;

    const onMove = (ev) => setPosition({ x: ev.clientX - offsetX, y: Math.max(0, ev.clientY - offsetY) });
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  // All matches of the Find text, using the options
  const getMatches = () => {
    if (!quill || findText === '') return [];
    let pattern = escapeRegExp(findText);
    if (wholeWord) pattern = `\\b${pattern}\\b`;
    const regex = new RegExp(pattern, matchCase ? 'g' : 'gi');
    return Array.from(getDocText(quill).matchAll(regex), (m) => ({ index: m.index, length: m[0].length }));
  };

  // A browser Range covering a match, so it can be painted
  const domRange = (index, length) => {
    try {
      const [startLeaf, startOffset] = quill.getLeaf(index);
      const [endLeaf, endOffset] = quill.getLeaf(index + length - 1);
      if (!startLeaf || !endLeaf) return null;
      if (startLeaf.domNode.nodeType !== 3 || endLeaf.domNode.nodeType !== 3) return null;
      const range = document.createRange();
      range.setStart(startLeaf.domNode, startOffset);
      range.setEnd(endLeaf.domNode, endOffset + 1);
      return range;
    } catch {
      return null;
    }
  };

  // Paint all matches, and the current one in a stronger colour
  const paintHighlights = (matches, currentIndex) => {
    if (!supportsHighlights) return;
    const others = new window.Highlight();
    const current = new window.Highlight();
    matches.forEach((match, i) => {
      const range = domRange(match.index, match.length);
      if (range) (i === currentIndex ? current : others).add(range);
    });
    CSS.highlights.set('wo-find', others);
    CSS.highlights.set('wo-find-current', current);
  };

  // Scroll the page area so the selected text is visible (works while zoomed)
  const scrollToSelection = () => {
    const area = quill.root.closest('.document-area');
    const selection = window.getSelection();
    if (!area || !selection || selection.rangeCount === 0) return;

    const rect = selection.getRangeAt(0).getBoundingClientRect();
    const areaRect = area.getBoundingClientRect();

    if (rect.top < areaRect.top + 40 || rect.bottom > areaRect.bottom - 40) {
      area.scrollTop += rect.top - areaRect.top - areaRect.height / 3;
    }
  };

  const findNext = () => {
    const matches = getMatches();
    if (matches.length === 0) {
      matchRef.current = null;
      setMessage('No matches found');
      return;
    }

    // Start after the cursor, or after our last match
    const selection = quill.getSelection();
    const last = matchRef.current;
    let start = 0;
    if (selection && !(last && selection.index === last.index && selection.length === last.length)) {
      start = selection.index + selection.length;
    } else if (last) {
      start = last.index + last.length;
    }

    const next = matches.find((m) => m.index >= start) || matches[0];   // wraps around
    matchRef.current = next;
    quill.setSelection(next.index, next.length);
    scrollToSelection();
    setMessage('');
  };

  // Previous match, wrapping to the last one
  const findPrev = () => {
    const matches = getMatches();
    if (matches.length === 0) {
      matchRef.current = null;
      setMessage('No matches found');
      return;
    }

    // Search backwards from the cursor, or from our last match
    const selection = quill.getSelection();
    const last = matchRef.current;
    let from = quill.getLength();
    if (selection && !(last && selection.index === last.index && selection.length === last.length)) {
      from = selection.index;
    } else if (last) {
      from = last.index;
    }

    const prev = [...matches].reverse().find((m) => m.index < from) || matches[matches.length - 1];
    matchRef.current = prev;
    quill.setSelection(prev.index, prev.length);
    scrollToSelection();
    setMessage('');
  };

  const inlineOnly = (formats) => {
    const result = {};
    INLINE_KEYS.forEach((key) => {
      if (formats[key]) result[key] = formats[key];
    });
    return result;
  };

  const replaceOne = () => {
    const last = matchRef.current;
    const isCurrent = last && getMatches().some((m) => m.index === last.index && m.length === last.length);

    // Nothing selected yet: just find the first match
    if (!isCurrent) {
      findNext();
      return;
    }

    const matchFormats = inlineOnly(quill.getFormat(last.index, last.length));
    quill.deleteText(last.index, last.length, 'user');
    if (replaceText) quill.insertText(last.index, replaceText, matchFormats, 'user');

    // Continue searching after the replaced text
    matchRef.current = { index: last.index + replaceText.length, length: 0 };
    findNext();
  };

  const replaceAll = () => {
    const matches = getMatches();
    if (matches.length === 0) {
      setMessage('No matches found');
      return;
    }

    // Go from the end so earlier positions stay correct
    for (let i = matches.length - 1; i >= 0; i--) {
      const { index, length } = matches[i];
      const matchFormats = inlineOnly(quill.getFormat(index, length));
      quill.deleteText(index, length, 'user');
      if (replaceText) quill.insertText(index, replaceText, matchFormats, 'user');
    }

    matchRef.current = null;
    setMessage(`${matches.length} replacement${matches.length > 1 ? 's' : ''} made`);
  };

  // Go To: jump to the first line on a page (based on our page measurements)
  const goToPage = () => {
    const page = parseInt(pageNumber, 10);
    if (!quill || !page || page < 1) {
      setMessage('Enter a page number');
      return;
    }

    const top = (page - 1) * (PAGE_HEIGHT + PAGE_GAP);
    const line = quill.getLines(0, quill.getLength()).find((l) => l.domNode.offsetTop >= top);

    if (!line) {
      setMessage(`The document has no page ${page}`);
      return;
    }

    quill.setSelection(quill.getIndex(line), 0);
    scrollToSelection();
    setMessage('');
  };

  // Keep the match count and the highlights up to date while the dialog is open
  useEffect(() => {
    if (!quill) return;

    const refresh = () => {
      if (tab === 'goto' || !findText) {
        clearHighlights();
        setStats({ total: 0, current: 0 });
        return;
      }
      const matches = getMatches();
      const probe = quill.getSelection() || matchRef.current;
      const current = probe
        ? matches.findIndex((m) => m.index === probe.index && m.length === probe.length)
        : -1;
      paintHighlights(matches, current);
      setStats({ total: matches.length, current: current + 1 });
    };

    refresh();
    quill.on('text-change', refresh);
    quill.on('selection-change', refresh);
    return () => {
      quill.off('text-change', refresh);
      quill.off('selection-change', refresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quill, findText, matchCase, wholeWord, tab]);

  // Remove the highlights when the dialog closes
  useEffect(() => clearHighlights, []);

  const countLabel = !findText || tab === 'goto'
    ? ''
    : stats.total === 0
      ? 'No matches found'
      : stats.current > 0
        ? `Match ${stats.current} of ${stats.total}`
        : `${stats.total} match${stats.total > 1 ? 'es' : ''} found`;

  const changeFindText = (value) => {
    setFindText(value);
    matchRef.current = null;
    setMessage('');
  };

  return (
    <div className="fr-dialog" style={{ left: position.x, top: position.y }} role="dialog" aria-label="Find and Replace">

      <div className="fr-titlebar" onMouseDown={startDrag}>
        <span>Find and Replace</span>
        <button title="Close" onMouseDown={keep} onClick={onClose}><X size={18} /></button>
      </div>

      <div className="fr-body">

        <div className="fr-tabs">
          <button className={tab === 'find' ? 'active' : ''} onMouseDown={keep} onClick={() => onTabChange('find')}>Find</button>
          <button className={tab === 'replace' ? 'active' : ''} onMouseDown={keep} onClick={() => onTabChange('replace')}>Replace</button>
          <button className={tab === 'goto' ? 'active' : ''} onMouseDown={keep} onClick={() => onTabChange('goto')}>Go To</button>
        </div>

        <div className="fr-panel">

          {tab !== 'goto' && (
            <label className="fr-field">
              <span>Find what:</span>
              <input
                ref={findInputRef}
                type="text"
                value={findText}
                onChange={(e) => changeFindText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  if (e.shiftKey) findPrev();
                  else findNext();
                  if (findInputRef.current) findInputRef.current.focus();
                }}
              />
            </label>
          )}

          {tab === 'replace' && (
            <label className="fr-field">
              <span>Replace with:</span>
              <input
                type="text"
                value={replaceText}
                onChange={(e) => setReplaceText(e.target.value)}
              />
            </label>
          )}

          {tab === 'goto' && (
            <>
              <div className="fr-field">
                <span>Go to what:</span>
                <strong>Page</strong>
              </div>
              <label className="fr-field">
                <span>Page number:</span>
                <input
                  type="number"
                  min="1"
                  value={pageNumber}
                  onChange={(e) => setPageNumber(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') goToPage();
                  }}
                />
              </label>
            </>
          )}

          {showMore && tab !== 'goto' && (
            <div className="fr-options">
              <label>
                <input
                  type="checkbox"
                  checked={matchCase}
                  onChange={(e) => { setMatchCase(e.target.checked); matchRef.current = null; setMessage(''); }}
                />
                Match case
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={wholeWord}
                  onChange={(e) => { setWholeWord(e.target.checked); matchRef.current = null; setMessage(''); }}
                />
                Find whole words only
              </label>
            </div>
          )}

          <div className="fr-message">{message || countLabel}</div>

        </div>

        <div className="fr-buttons">
          {tab !== 'goto' && (
            <button className="fr-more" onMouseDown={keep} onClick={() => setShowMore(!showMore)}>
              {showMore ? '<< Less' : 'More >>'}
            </button>
          )}

          <span className="fr-spacer"></span>

          {tab === 'replace' && (
            <>
              <button disabled={!findText} onMouseDown={keep} onClick={replaceOne}>Replace</button>
              <button disabled={!findText} onMouseDown={keep} onClick={replaceAll}>Replace All</button>
            </>
          )}

          {tab !== 'goto' && (
            <>
              <button disabled={!findText} onMouseDown={keep} onClick={findPrev}>Previous</button>
              <button disabled={!findText} onMouseDown={keep} onClick={findNext}>Find Next</button>
            </>
          )}

          {tab === 'goto' && (
            <button disabled={!pageNumber} onMouseDown={keep} onClick={goToPage}>Go To</button>
          )}

          <button onMouseDown={keep} onClick={onClose}>{tab === 'goto' ? 'Close' : 'Cancel'}</button>
        </div>

      </div>
    </div>
  );
}

export default FindReplaceDialog;