// Spreadsheet.jsx — one embedded worksheet: name bar + formula bar + grid.
// Mounted by the Quill "spreadsheet" blot. State that must be saved lives in `manager`.
import { useRef, useState, useSyncExternalStore } from 'react';
import manager, { toAddress, colToName } from './CellReferenceManager';
import FormulaBar from './FormulaBar';
import SpreadsheetGrid from './SpreadsheetGrid';
import SheetContextMenu from './SheetContextMenu';
import SheetFormatBar from './SheetFormatBar';
import { notify } from '../../utils/notify';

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
  const [menu, setMenu] = useState(null); // { x, y } while the row / column menu is open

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

  /* ---- rows, columns and sorting (the menu) ---- */
  const r1 = Math.min(sel.r, anchor.r);
  const r2 = Math.max(sel.r, anchor.r);
  const c1 = Math.min(sel.c, anchor.c);
  const c2 = Math.max(sel.c, anchor.c);
  const rowCount = r2 - r1 + 1;
  const colCount = c2 - c1 + 1;
  const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

  const closeMenu = () => {
    setMenu(null);
    focusGrid();
  };

  // Runs one change; a problem (for example "too many rows") is shown as a notification
  const run = (change) => {
    setMenu(null);
    if (draft !== null) commit(null);
    try {
      change();
    } catch (error) {
      notify((error && error.message) || 'Could not change the spreadsheet.');
    }
    focusGrid();
  };

  const moveSelection = (dr, dc) => {
    const keep = (p) => ({
      r: clamp(p.r + dr, 0, Math.max(manager.sheets.get(sheetId).rows - 1, 0)),
      c: clamp(p.c + dc, 0, Math.max(manager.sheets.get(sheetId).cols - 1, 0)),
    });
    setSel(keep);
    setAnchor(keep);
  };

  const insert = (axis, index, count, shiftSelection) => {
    run(() => {
      const added = manager.insertLines(sheetId, axis, index, count);
      if (shiftSelection) moveSelection(axis === 'row' ? added : 0, axis === 'col' ? added : 0);
    });
  };

  const remove = (axis, first, count) => {
    const noun = plural(count, axis === 'row' ? 'row' : 'column');
    if (
      manager.linesHaveData(sheetId, axis, first, count) &&
      !window.confirm(`Delete ${noun}? Everything in ${count > 1 ? 'them' : 'it'} will be removed.`)
    ) {
      closeMenu();
      return;
    }
    run(() => {
      manager.deleteLines(sheetId, axis, first, count);
      moveSelection(0, 0); // keeps the selection inside the smaller sheet
    });
  };

  // Sorts whole rows, so every column moves with them. A single selected row sorts all the
  // data below row 1 (row 1 stays on top as the header); a selection of several rows sorts those rows.
  const sort = (ascending) => {
    run(() => {
      const used = manager.usedExtent(sheetId);
      const single = r1 === r2;
      const top = single ? 1 : r1;
      const bottom = single ? used.row : r2;
      if (used.row < 0 || bottom <= top - 1 || (single && used.row < 2)) {
        notify('There is nothing to sort. Type some data first, or select the rows to sort.');
        return;
      }
      manager.sortBlock(
        sheetId,
        { top, bottom, left: 0, right: Math.max(used.col, sel.c) },
        sel.c,
        ascending
      );
    });
  };

  // Formatting goes to every selected cell
  const applyFormat = (changes) => {
    run(() => manager.formatRange(sheetId, { r1, r2, c1, c2 }, changes));
  };
  const clearFormat = () => {
    run(() => manager.clearFormats(sheetId, { r1, r2, c1, c2 }));
  };

  const menuItems = [
    { label: `Insert ${plural(rowCount, 'row')} above`, onClick: () => insert('row', r1, rowCount, true) },
    { label: `Insert ${plural(rowCount, 'row')} below`, onClick: () => insert('row', r2 + 1, rowCount, false) },
    { label: `Insert ${plural(colCount, 'column')} left`, onClick: () => insert('col', c1, colCount, true) },
    { label: `Insert ${plural(colCount, 'column')} right`, onClick: () => insert('col', c2 + 1, colCount, false) },
    { divider: true },
    { label: `Delete ${plural(rowCount, 'row')}`, danger: true, onClick: () => remove('row', r1, rowCount) },
    { label: `Delete ${plural(colCount, 'column')}`, danger: true, onClick: () => remove('col', c1, colCount) },
    { divider: true },
    { label: `Sort A → Z by column ${colToName(sel.c)}`, onClick: () => sort(true) },
    { label: `Sort Z → A by column ${colToName(sel.c)}`, onClick: () => sort(false) },
  ];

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
        <button
          type="button"
          className="wo-sheet-actions"
          title="Insert or delete rows and columns, sort (or right-click the grid)"
          aria-haspopup="menu"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setMenu({ x: box.left, y: box.bottom + 4 });
          }}
        >
          Rows &amp; columns ▾
        </button>
      </div>

      <SheetFormatBar
        fmt={manager.getFormat(sheetId, address)}
        onChange={applyFormat}
        onClear={clearFormat}
      />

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
        onMenu={setMenu}
      />

      {menu && <SheetContextMenu x={menu.x} y={menu.y} items={menuItems} onClose={closeMenu} />}
    </div>
  );
}

export default Spreadsheet;
