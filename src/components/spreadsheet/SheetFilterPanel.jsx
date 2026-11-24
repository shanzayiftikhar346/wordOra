import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// "Filter by column X": pick the values to keep. The other rows are hidden (nothing is deleted).
//   values: [{ value, count }]   allowed: the values that start out ticked
function SheetFilterPanel({ x, y, columnName, values, allowed, onApply, onClearFilter, onClose, hasFilter }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const [ticked, setTicked] = useState(() => new Set(allowed));
  const [search, setSearch] = useState('');

  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useLayoutEffect(() => {
    const box = ref.current && ref.current.getBoundingClientRect();
    if (!box) return;
    const margin = 8;
    setPos({
      left: Math.max(margin, Math.min(x, window.innerWidth - box.width - margin)),
      top: Math.max(margin, Math.min(y, window.innerHeight - box.height - margin)),
    });
  }, [x, y]);

  useEffect(() => {
    const away = (e) => {
      if (ref.current && !ref.current.contains(e.target)) closeRef.current();
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
      }
    };
    document.addEventListener('mousedown', away, true);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('mousedown', away, true);
      document.removeEventListener('keydown', key, true);
    };
  }, []);

  const label = (value) => (value === '' ? '(Blanks)' : value);
  const shown = values.filter((v) => label(v.value).toLowerCase().includes(search.trim().toLowerCase()));
  const toggle = (value) => {
    setTicked((current) => {
      const next = new Set(current);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  };

  return createPortal(
    <div
      ref={ref}
      className="wo-filter-panel"
      role="dialog"
      aria-label={`Filter column ${columnName}`}
      style={{ left: pos.left, top: pos.top }}
    >
      <div className="wo-filter-title">Filter column {columnName}</div>
      <input
        className="wo-filter-search"
        type="search"
        placeholder="Search values"
        aria-label="Search values"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="wo-filter-links">
        <button type="button" onClick={() => setTicked(new Set(values.map((v) => v.value)))}>Select all</button>
        <button type="button" onClick={() => setTicked(new Set())}>Clear all</button>
      </div>
      <div className="wo-filter-list">
        {shown.length === 0 && <p className="wo-filter-none">No values match.</p>}
        {shown.map((v) => (
          <label key={v.value} className="wo-filter-row">
            <input type="checkbox" checked={ticked.has(v.value)} onChange={() => toggle(v.value)} />
            <span className="wo-filter-value">{label(v.value)}</span>
            <span className="wo-filter-count">{v.count}</span>
          </label>
        ))}
      </div>
      <div className="wo-filter-actions">
        {hasFilter && (
          <button type="button" className="wo-filter-secondary" onClick={onClearFilter}>Clear filter</button>
        )}
        <button type="button" className="wo-filter-secondary" onClick={onClose}>Cancel</button>
        <button
          type="button"
          className="wo-filter-primary"
          disabled={ticked.size === 0}
          title={ticked.size === 0 ? 'Tick at least one value' : undefined}
          onClick={() => onApply([...ticked])}
        >
          Apply
        </button>
      </div>
    </div>,
    document.body
  );
}

export default SheetFilterPanel;
