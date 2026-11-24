// SpreadsheetGrid.jsx — column headers, row headers, cells, selection, keyboard,
// copy / paste, column + row resizing. Pure view: data changes go through `manager`.
import { memo, useEffect, useRef } from 'react';
import manager, {
  colToName,
  toAddress,
  displayValue,
  DEFAULT_COL_WIDTH,
  DEFAULT_ROW_HEIGHT
} from './CellReferenceManager';
import { formatStyle } from './cellFormat';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

const Cell = memo(function Cell({
  r, c, text, fmt, selected, active, inRange, editing, draft, onDraft, onEditKey, onEditBlur
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      const el = inputRef.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
    // only when editing starts
  }, [editing]);

  const cls =
    'wo-cell' +
    (inRange ? ' in-range' : '') +
    (selected ? ' selected' : '') +
    (active ? ' active' : '');

  return (
    <td
      className={cls}
      data-r={r}
      data-c={c}
      style={fmt && fmt.bg ? { '--cell-bg': fmt.bg } : undefined}
    >
      {editing ? (
        <input
          ref={inputRef}
          className="wo-cell-input"
          value={draft}
          spellCheck={false}
          onChange={(e) => onDraft(e.target.value)}
          onKeyDown={onEditKey}
          onBlur={onEditBlur}
        />
      ) : (
        <div className="wo-cell-text" style={formatStyle(fmt)}>{text}</div>
      )}
    </td>
  );
});

function SpreadsheetGrid({
  sheet, sel, anchor, setSel, setAnchor,
  draft, editingInCell, setDraft, startEdit, commit, cancel, containerRef, onMenu, hiddenRows
}) {
  const dragging = useRef(false);

  const r1 = Math.min(sel.r, anchor.r);
  const r2 = Math.max(sel.r, anchor.r);
  const c1 = Math.min(sel.c, anchor.c);
  const c2 = Math.max(sel.c, anchor.c);

  useEffect(() => {
    const up = () => { dragging.current = false; };
    document.addEventListener('mouseup', up);
    return () => document.removeEventListener('mouseup', up);
  }, []);

  const select = (r, c, extend) => {
    if (draft !== null) commit(null);
    setSel({ r, c });
    if (!extend) setAnchor({ r, c });
  };

  /* ---- mouse (delegated) ---- */
  const cellFromEvent = (e) => {
    const td = e.target.closest && e.target.closest('td[data-r]');
    return td ? { r: Number(td.dataset.r), c: Number(td.dataset.c) } : null;
  };

  const onMouseDown = (e) => {
    if (e.button !== 0) return;
    const hit = cellFromEvent(e);
    if (!hit) return;
    if (editingInCell && hit.r === sel.r && hit.c === sel.c) return; // clicking inside the editor
    dragging.current = true;
    select(hit.r, hit.c, e.shiftKey);
    if (containerRef.current) containerRef.current.focus();
  };

  const onMouseOver = (e) => {
    if (!dragging.current || !(e.buttons & 1)) return;
    const hit = cellFromEvent(e);
    if (hit && (hit.r !== sel.r || hit.c !== sel.c)) setSel(hit);
  };

  const onDoubleClick = (e) => {
    const hit = cellFromEvent(e);
    if (hit) startEdit();
  };

  /* ---- whole rows / columns / sheet (click a header) ---- */
  const selectLine = (kind, index, extend) => {
    if (draft !== null) commit(null);
    if (kind === 'col') {
      if (extend) setSel({ r: 0, c: index });
      else { setAnchor({ r: sheet.rows - 1, c: index }); setSel({ r: 0, c: index }); }
    } else if (kind === 'row') {
      if (extend) setSel({ r: index, c: 0 });
      else { setAnchor({ r: index, c: sheet.cols - 1 }); setSel({ r: index, c: 0 }); }
    } else {
      setAnchor({ r: sheet.rows - 1, c: sheet.cols - 1 });
      setSel({ r: 0, c: 0 });
    }
    if (containerRef.current) containerRef.current.focus();
  };

  /* ---- right-click: the menu of row / column actions ---- */
  const onContextMenu = (e) => {
    if (!onMenu || (e.target.tagName === 'INPUT')) return; // leave the browser menu for the cell editor
    e.preventDefault();

    const cell = cellFromEvent(e);
    const head = e.target.closest && e.target.closest('th[data-head]');
    const inRangeNow = (r, c) => r >= r1 && r <= r2 && c >= c1 && c <= c2;

    if (cell && !inRangeNow(cell.r, cell.c)) select(cell.r, cell.c, false);
    else if (head) {
      const kind = head.dataset.head;
      const index = Number(head.dataset.index);
      const inside = kind === 'row' ? index >= r1 && index <= r2 : index >= c1 && index <= c2;
      if (!inside) selectLine(kind, index, false);
    }
    onMenu({ x: e.clientX, y: e.clientY });
  };

  /* ---- keyboard (focus is on the scroll container) ---- */
  const onKeyDown = (e) => {
    if (e.target !== e.currentTarget) return;
    const mod = e.ctrlKey || e.metaKey;
    // filtered (hidden) rows are skipped when moving up and down
    const nextRow = (from, dr) => {
      if (dr === 0) return from;
      let r = from;
      for (;;) {
        r += dr;
        if (r < 0 || r >= sheet.rows) return from;
        if (!hiddenRows.has(r)) return r;
      }
    };

    const move = (dr, dc, extend) => {
      select(
        nextRow(sel.r, dr),
        clamp(sel.c + dc, 0, sheet.cols - 1),
        extend
      );
    };

    switch (e.key) {
      case 'ArrowUp': e.preventDefault(); move(-1, 0, e.shiftKey); return;
      case 'ArrowDown': e.preventDefault(); move(1, 0, e.shiftKey); return;
      case 'ArrowLeft': e.preventDefault(); move(0, -1, e.shiftKey); return;
      case 'ArrowRight': e.preventDefault(); move(0, 1, e.shiftKey); return;
      case 'Tab': e.preventDefault(); move(0, e.shiftKey ? -1 : 1, false); return;
      case 'Enter': e.preventDefault(); move(e.shiftKey ? -1 : 1, 0, false); return;
      case 'F2': e.preventDefault(); startEdit(); return;
      case 'Delete':
      case 'Backspace':
        e.preventDefault();
        clearRange();
        return;
      default:
        if (!mod && !e.altKey && e.key.length === 1) {
          e.preventDefault();
          startEdit(e.key);
        }
    }
  };

  const clearRange = () => {
    const entries = [];
    // rows hidden by a filter are left alone
    for (let r = r1; r <= r2; r++) {
      if (hiddenRows.has(r)) continue;
      for (let c = c1; c <= c2; c++) entries.push([toAddress(r, c), '']);
    }
    manager.setCells(sheet.id, entries);
  };

  const rangeToText = () => {
    const rows = [];
    for (let r = r1; r <= r2; r++) {
      if (hiddenRows.has(r)) continue; // only the visible rows are copied
      const row = [];
      for (let c = c1; c <= c2; c++) row.push(sheet.cells[toAddress(r, c)] ?? '');
      rows.push(row.join('\t'));
    }
    return rows.join('\n');
  };

  const onCopy = (e) => {
    if (e.target !== e.currentTarget) return;
    e.clipboardData.setData('text/plain', rangeToText());
    e.preventDefault();
  };

  const onCut = (e) => {
    if (e.target !== e.currentTarget) return;
    e.clipboardData.setData('text/plain', rangeToText());
    e.preventDefault();
    clearRange();
  };

  const onPaste = (e) => {
    if (e.target !== e.currentTarget) return;
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;
    e.preventDefault();

    const lines = text.replace(/\r/g, '').split('\n');
    if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();

    const entries = [];
    let maxC = sel.c;
    let maxR = sel.r;
    lines.forEach((line, i) => {
      line.split('\t').forEach((value, j) => {
        const r = sel.r + i;
        const c = sel.c + j;
        if (r >= sheet.rows || c >= sheet.cols) return; // clip to the sheet
        entries.push([toAddress(r, c), value]);
        maxR = Math.max(maxR, r);
        maxC = Math.max(maxC, c);
      });
    });
    manager.setCells(sheet.id, entries);
    setAnchor({ r: sel.r, c: sel.c });
    setSel({ r: maxR, c: maxC });
  };

  /* ---- resizing ---- */
  const startResize = (e, kind, index) => {
    e.preventDefault();
    e.stopPropagation();
    const startPos = kind === 'col' ? e.clientX : e.clientY;
    const startSize =
      kind === 'col'
        ? sheet.colWidths[index] || DEFAULT_COL_WIDTH
        : sheet.rowHeights[index] || DEFAULT_ROW_HEIGHT;

    const move = (ev) => {
      const delta = (kind === 'col' ? ev.clientX : ev.clientY) - startPos;
      if (kind === 'col') manager.setColWidth(sheet.id, index, startSize + delta);
      else manager.setRowHeight(sheet.id, index, startSize + delta);
    };
    const up = () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
    };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  };

  /* ---- editor handlers ---- */
  
const onEditKey = (e) => {
  // Prevent Quill from handling spreadsheet keyboard events.
  e.stopPropagation();

  if (e.key === 'Enter') {
    e.preventDefault();
    commit({ dr: e.shiftKey ? -1 : 1, dc: 0 });
  } else if (e.key === 'Tab') {
    e.preventDefault();
    commit({ dr: 0, dc: e.shiftKey ? -1 : 1 });
  } else if (e.key === 'Escape') {
    e.preventDefault();
    cancel();
  }
};


  const onEditBlur = (e) => {
    const root = containerRef.current && containerRef.current.parentNode;
    if (root && e.relatedTarget && root.contains(e.relatedTarget)) return;
    commit(null);
  };

  const cols = [];
  for (let c = 0; c < sheet.cols; c++) cols.push(c);
  const rows = [];
  for (let r = 0; r < sheet.rows; r++) if (!hiddenRows.has(r)) rows.push(r);

  return (
    <div
      className="wo-sheet-scroll"
      tabIndex={0}
      ref={containerRef}
      onKeyDown={onKeyDown}
      onCopy={onCopy}
      onCut={onCut}
      onPaste={onPaste}
      onContextMenu={onContextMenu}
    >
      <table className="wo-grid">
        <colgroup>
          <col style={{ width: 44 }} />
          {cols.map((c) => (
            <col key={c} style={{ width: sheet.colWidths[c] || DEFAULT_COL_WIDTH }} />
          ))}
        </colgroup>

        <thead>
          <tr>
            <th
              className="wo-corner"
              title="Select all"
              data-head="all"
              onMouseDown={(e) => e.button === 0 && selectLine('all')}
            />
            {cols.map((c) => (
              <th
                key={c}
                className={'wo-colhead' + (c >= c1 && c <= c2 ? ' hl' : '') + (sheet.filter && sheet.filter.col === c ? ' filtered' : '')}
                data-head="col"
                data-index={c}
                onMouseDown={(e) => e.button === 0 && selectLine('col', c, e.shiftKey)}
              >
                {colToName(c)}
                <span className="wo-rs wo-rs-col" onMouseDown={(e) => startResize(e, 'col', c)} />
              </th>
            ))}
          </tr>
        </thead>

        <tbody onMouseDown={onMouseDown} onMouseOver={onMouseOver} onDoubleClick={onDoubleClick}>
          {rows.map((r) => (
            <tr key={r} style={{ height: sheet.rowHeights[r] || DEFAULT_ROW_HEIGHT }}>
              <th
                className={'wo-rowhead' + (r >= r1 && r <= r2 ? ' hl' : '')}
                data-head="row"
                data-index={r}
                onMouseDown={(e) => e.button === 0 && selectLine('row', r, e.shiftKey)}
              >
                {r + 1}
                <span className="wo-rs wo-rs-row" onMouseDown={(e) => startResize(e, 'row', r)} />
              </th>
              {cols.map((c) => {
                const active = r === sel.r && c === sel.c;
                return (
                  <Cell
                    key={c}
                    r={r}
                    c={c}
                    text={displayValue(sheet, toAddress(r, c))}
                    fmt={sheet.formats[toAddress(r, c)]}
                    active={active}
                    selected={active}
                    inRange={r >= r1 && r <= r2 && c >= c1 && c <= c2 && !active}
                    editing={active && editingInCell}
                    draft={active && editingInCell ? draft : ''}
                    onDraft={active ? setDraft : null}
                    onEditKey={active ? onEditKey : null}
                    onEditBlur={active ? onEditBlur : null}
                  />
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default SpreadsheetGrid;
