// Spreadsheet.jsx — one embedded worksheet: name bar + formula bar + grid.
// Mounted by the Quill "spreadsheet" blot. State that must be saved lives in `manager`.
import { useRef, useState, useSyncExternalStore } from 'react';
import manager, { toAddress, colToName, MAX_ROWS, MAX_COLS } from './CellReferenceManager';
import FormulaBar from './FormulaBar';
import SpreadsheetGrid from './SpreadsheetGrid';
import SheetContextMenu from './SheetContextMenu';
import SheetFormatBar from './SheetFormatBar';
import SheetFilterPanel from './SheetFilterPanel';
import SheetResizeHandles from './SheetResizeHandles';
import useSheetResize from './useSheetResize';
import { filterValues, toCsv, csvToSheet } from './sheetOps';
import { saveTextFile } from '../../utils/saveTextFile';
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
  const [menu, setMenu] = useState(null); // { x, y, kind } while a menu is open: kind "rows" (default) or "data"
  const [panel, setPanel] = useState(null); // the filter panel, while it is open
  const fileInput = useRef(null);
  const boxRef = useRef(null);
  const resize = useSheetResize(
    sheetId,
    {
      width: sheet ? sheet.width : null,
      height: sheet ? sheet.height : null,
      offsetX: sheet ? sheet.offsetX : null,
      offsetY: sheet ? sheet.offsetY : null,
    },
    boxRef
  );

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
    const hadFilter = Boolean(manager.sheets.get(sheetId) && manager.sheets.get(sheetId).filter);
    try {
      change();
      const now = manager.sheets.get(sheetId);
      if (hadFilter && now && !now.filter) notify('The filter was cleared because rows changed.', 'info');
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

  /* ---- filter, CSV import and export (the "Data" menu) ---- */
  const used = manager.usedExtent(sheetId);

  const openFilter = (anchorPoint) => {
    const single = r1 === r2;
    const top = single ? 1 : r1; // a single selected row: row 1 stays out as the header
    const bottom = single ? used.row : r2;
    if (bottom < top) {
      notify('There is nothing to filter. Type some data first, or select the rows to filter.');
      return;
    }
    const values = filterValues(sheet, sel.c, top, bottom);
    const f = sheet.filter;
    const same = f && f.col === sel.c && f.top === top && f.bottom === bottom;
    setMenu(null);
    setPanel({
      ...anchorPoint, col: sel.c, top, bottom, values,
      allowed: same ? f.allowed : values.map((v) => v.value),
    });
  };

  const applyFilter = (allowed) => {
    const p = panel;
    setPanel(null);
    try {
      manager.setFilter(sheetId, { col: p.col, top: p.top, bottom: p.bottom, allowed });
    } catch (error) {
      notify((error && error.message) || 'Could not filter the rows.');
    }
    focusGrid();
  };

  const clearFilterNow = () => {
    setPanel(null);
    manager.clearFilter(sheetId);
    focusGrid();
  };

  const fileBase = (sheet.name || 'spreadsheet').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'spreadsheet';

  const exportCsv = (mode) => {
    setMenu(null);
    if (used.row < 0) {
      notify('There is nothing to export yet.');
      focusGrid();
      return;
    }
    // a leading BOM makes Excel read accented letters correctly
    saveTextFile(`${fileBase}${mode === 'formulas' ? ' (formulas)' : ''}.csv`, '\uFEFF' + toCsv(sheet, { mode }), 'text/csv');
    focusGrid();
  };

  const chooseImport = () => {
    setMenu(null);
    if (fileInput.current) fileInput.current.click();
  };

  const importCsv = async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = ''; // the same file can be chosen again later
    if (!file) return;

    if (!/\.(csv|tsv|txt)$/i.test(file.name) && !/^text\//.test(file.type)) {
      notify('Choose a .csv, .tsv or .txt file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('That file is larger than 2 MB.');
      return;
    }
    if (used.row >= 0 && !window.confirm('Replace everything in this spreadsheet with the contents of the file?')) return;

    try {
      const imported = csvToSheet(await file.text(), { rows: MAX_ROWS, cols: MAX_COLS });
      manager.replaceContents(sheetId, imported);
      setSel({ r: 0, c: 0 });
      setAnchor({ r: 0, c: 0 });
      notify(`Imported ${imported.rows} rows and ${imported.cols} columns from ${file.name}.`, 'success');
    } catch (error) {
      notify((error && error.message) || 'Could not read that file.');
    }
    focusGrid();
  };

  const dataItems = [
    { label: `Filter by column ${colToName(sel.c)}…`, onClick: () => openFilter({ x: menu.x, y: menu.y }) },
    { label: 'Clear filter', disabled: !sheet.filter, onClick: clearFilterNow },
    { divider: true },
    { label: 'Import CSV file…', onClick: chooseImport },
    { label: 'Export as CSV (values)', onClick: () => exportCsv('values') },
    { label: 'Export as CSV (formulas)', onClick: () => exportCsv('formulas') },
  ];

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
    <div
      ref={boxRef}
      className={
        'wo-sheet-box' +
        (resize.selected ? ' object-selected' : '') +
        (resize.hasHeight ? ' fixed-height' : '') +
        (resize.dragging ? ' resizing' : '')
      }
      style={{
        ...resize.style,
        ...(sheet.width ? { width: sheet.width } : null),
        ...(sheet.height
          ? { '--sheet-h': `${Math.max(60, sheet.height - 90)}px` }
          : null)
      }}
      onPointerDown={resize.onBoxPointerDown}
    >
      {resize.selected && <SheetResizeHandles onStart={resize.startResize} />}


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
        <button
          type="button"
          className="wo-sheet-actions"
          title="Filter rows, import or export a CSV file"
          aria-haspopup="menu"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setMenu({ x: box.left, y: box.bottom + 4, kind: 'data' });
          }}
        >
          Data ▾
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".csv,.tsv,.txt,text/csv,text/plain"
          hidden
          onChange={importCsv}
        />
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
        hiddenRows={manager.hiddenRows(sheetId)}
      />

      {menu && (
        <SheetContextMenu
          x={menu.x}
          y={menu.y}
          items={menu.kind === 'data' ? dataItems : menuItems}
          onClose={closeMenu}
        />
      )}

      {panel && (
        <SheetFilterPanel
          x={panel.x}
          y={panel.y}
          columnName={colToName(panel.col)}
          values={panel.values}
          allowed={panel.allowed}
          hasFilter={Boolean(sheet.filter)}
          onApply={applyFilter}
          onClearFilter={clearFilterNow}
          onClose={() => {
            setPanel(null);
            focusGrid();
          }}
        />
      )}
    </div>
  );
}

export default Spreadsheet;
