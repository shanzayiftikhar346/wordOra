import { useState, useEffect, useRef } from 'react';
import { X, Search } from 'lucide-react';

// Must match PAGE_HEIGHT and PAGE_GAP in Editor.jsx
const PAGE_HEIGHT = 1123;
const PAGE_GAP = 24;

function NavigationPane({ quill, pageCount, focusKey, onClose }) {

  const [tab, setTab] = useState('results');
  const [version, setVersion] = useState(0);     // goes up on every edit, to refresh the lists
  const inputRef = useRef(null);

  // Start with the selected text, if there is a short one
  const [query, setQuery] = useState(() => {
    if (!quill) return '';
    const range = quill.getSelection();
    if (!range || range.length === 0 || range.length > 80) return '';
    const text = quill.getText(range.index, range.length);
    return text.includes('\n') ? '' : text;
  });

  // Focus the search box when the pane opens, and again on every Ctrl+F
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [focusKey]);

  // Refresh the lists when the document changes
  useEffect(() => {
    if (!quill) return;
    const refresh = () => setVersion((v) => v + 1);
    quill.on('text-change', refresh);
    return () => quill.off('text-change', refresh);
  }, [quill]);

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

  const goTo = (index, length = 0) => {
    quill.setSelection(index, length);
    scrollToSelection();
  };

  // ---------- Data for the three tabs ----------

  const lines = quill ? quill.getLines(0, quill.getLength()) : [];

  const headings = lines
    .filter((line) => /^H[1-6]$/.test(line.domNode.tagName))
    .map((line) => ({
      index: quill.getIndex(line),
      level: Number(line.domNode.tagName[1]),
      text: line.domNode.textContent.trim() || '(empty heading)'
    }));

  const pages = Array.from({ length: pageCount }, (_, i) => {
    const top = i * (PAGE_HEIGHT + PAGE_GAP);
    const line = lines.find((l) => l.domNode.offsetTop >= top);
    return {
      number: i + 1,
      index: line ? quill.getIndex(line) : null,
      text: line ? line.domNode.textContent.trim() : ''
    };
  });

  const results = [];
  if (quill && query.trim() !== '') {
    const text = quill.getText();
    const lower = text.toLowerCase();
    const q = query.toLowerCase();
    let at = lower.indexOf(q);
    while (at !== -1 && results.length < 200) {
      results.push({
        index: at,
        before: text.slice(Math.max(0, at - 25), at).replace(/\n/g, ' '),
        match: text.slice(at, at + q.length),
        after: text.slice(at + q.length, at + q.length + 25).replace(/\n/g, ' ')
      });
      at = lower.indexOf(q, at + q.length);
    }
  }

  const changeQuery = (value) => {
    setQuery(value);
    setTab('results');   // typing shows the results, like Word
  };

  return (
    <aside className="nav-pane">

      <div className="nav-header">
        <h3>Navigation</h3>
        <button title="Close" onClick={onClose}><X size={18} /></button>
      </div>

      <div className="nav-search">
        <input
          ref={inputRef}
          type="text"
          placeholder="Search document"
          value={query}
          onChange={(e) => changeQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results.length > 0) goTo(results[0].index, query.length);
            if (e.key === 'Escape') onClose();
          }}
        />
        <Search size={16} />
      </div>

      <div className="nav-tabs">
        <button className={tab === 'headings' ? 'active' : ''} onClick={() => setTab('headings')}>Headings</button>
        <button className={tab === 'pages' ? 'active' : ''} onClick={() => setTab('pages')}>Pages</button>
        <button className={tab === 'results' ? 'active' : ''} onClick={() => setTab('results')}>Results</button>
      </div>

      <div className="nav-body">

        {tab === 'headings' && (
          headings.length === 0 ? (
            <p className="nav-empty">No headings yet. Apply Heading 1 or Heading 2 from the Home tab and they will appear here.</p>
          ) : (
            headings.map((h, i) => (
              <button
                key={i}
                className="nav-item"
                style={{ paddingLeft: 10 + (h.level - 1) * 14 }}
                onClick={() => goTo(h.index)}
              >
                {h.text}
              </button>
            ))
          )
        )}

        {tab === 'pages' && (
          pages.map((p) => (
            <button
              key={p.number}
              className="nav-page"
              disabled={p.index === null}
              onClick={() => goTo(p.index)}
            >
              <span className="nav-page-number">Page {p.number}</span>
              <span className="nav-page-text">{p.text || '(empty)'}</span>
            </button>
          ))
        )}

        {tab === 'results' && (
          query.trim() === '' ? (
            <p className="nav-empty">
              Text, headings and more: Word can find just about anything in your document.
              <br /><br />
              Type in the search box above to find text.
            </p>
          ) : results.length === 0 ? (
            <p className="nav-empty">No matches found.</p>
          ) : (
            <>
              <p className="nav-count">{results.length}{results.length === 200 ? '+' : ''} result{results.length > 1 ? 's' : ''}</p>
              {results.map((r) => (
                <button key={r.index} className="nav-item" onClick={() => goTo(r.index, r.match.length)}>
                  {r.before}<mark>{r.match}</mark>{r.after}
                </button>
              ))}
            </>
          )
        )}

      </div>
    </aside>
  );
}

export default NavigationPane;