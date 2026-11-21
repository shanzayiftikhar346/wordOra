// Spreadsheet.jsx — one embedded worksheet: name bar + formula bar + grid.
// Mounted by the Quill "spreadsheet" blot. State that must be saved lives in `manager`.
import { useRef, useState, useSyncExternalStore } from 'react';
import manager, { toAddress } from './CellReferenceManager';
import FormulaBar from './FormulaBar';
import SpreadsheetGrid from './SpreadsheetGrid';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function Spreadsheet({ sheetId }) {
  // re-render whenever any sheet data changes
  useSyncExternalStore(manager.subscribe, manager.getVersion);

  const sheet = manager.sheets.get(sheetId);

  const [sel, setSel] = useState({ r: 0, c: 0 });
  const [anchor, setAnchor] = useState({ r: 0, c: 0 });
  const [draft, setDraft] = useState(null); // null = not editing
  const [source, setSource] = useState('cell'); // where editing started: 'cell' | 'bar'
  const gridRef = useRef(null);

  if (!sheet) return null;

  const address = toAddress(sel.r, sel.c);
  const raw = sheet.cells[address] ?? '';

  const focusGrid = () => {
    if (gridRef.current) gridRef.current.focus();
  };

  // Write the draft into the selected cell, then optionally move the selection.
  const commit = (move) => {
    if (draft !== null) manager.setCell(sheetId, address, draft);
    setDraft(null);
    if (move) {
      const r = clamp(sel.r + move.dr, 0, sheet.rows - 1);
      const c = clamp(sel.c + move.dc, 0, sheet.cols - 1);
      setSel({ r, c });
      setAnchor({ r, c });
    }
    focusGrid();
  };

  const cancel = () => {
    setDraft(null);
    focusGrid();
  };

  const startEdit = (initial) => {
    setSource('cell');
    setDraft(initial !== undefined ? initial : raw);
  };

  return (
    <div className="wo-sheet-box">
      <div className="wo-sheet-title">
        <input
          className="wo-sheet-name"
          defaultValue={sheet.name}
          key={sheet.name}
          spellCheck={false}
          title="Spreadsheet name (used when pinning a #reference)"
          onBlur={(e) => manager.rename(sheetId, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.target.blur();
          }}
        />
        <span className="wo-sheet-dims">
          {sheet.rows} × {sheet.cols}
        </span>
      </div>

      <FormulaBar
        address={address}
        value={draft !== null ? draft : raw}
        onFocus={() => {
          if (draft === null) {
            setSource('bar');
            setDraft(raw);
          }
        }}
        onChange={(v) => {
          setSource('bar');
          setDraft(v);
        }}
        onCommit={() => commit(null)}
        onCancel={cancel}
        onBlur={(e) => {
          // clicking out of the sheet (e.g. back into the document) keeps the typed value
          const box = e.currentTarget.closest('.wo-sheet-box');
          if (draft !== null && source === 'bar' && !(box && box.contains(e.relatedTarget))) {
            manager.setCell(sheetId, address, draft);
            setDraft(null);
          }
        }}
      />

      <SpreadsheetGrid
        sheet={sheet}
        sel={sel}
        anchor={anchor}
        setSel={setSel}
        setAnchor={setAnchor}
        draft={draft}
        editingInCell={draft !== null && source === 'cell'}
        setDraft={setDraft}
        startEdit={startEdit}
        commit={commit}
        cancel={cancel}
        containerRef={gridRef}
      />
    </div>
  );
}

export default Spreadsheet;
