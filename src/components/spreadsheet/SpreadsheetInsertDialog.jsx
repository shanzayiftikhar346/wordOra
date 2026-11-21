// SpreadsheetInsertDialog.jsx — asks for rows / columns.
// Reused for Table too (pass title / limits). Uses the existing .dialog styles.
import { useState, useEffect } from 'react';
import { MAX_ROWS, MAX_COLS } from './CellReferenceManager';

function SpreadsheetInsertDialog({
  title = 'Insert Spreadsheet',
  maxRows = MAX_ROWS,
  maxCols = MAX_COLS,
  defaultRows = 10,
  defaultCols = 5,
  onInsert,
  onClose
}) {
  const [rows, setRows] = useState(String(defaultRows));
  const [cols, setCols] = useState(String(defaultCols));
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = (e) => {
    e.preventDefault();
    const r = Number(rows);
    const c = Number(cols);

    if (!Number.isInteger(r) || r < 1 || r > maxRows) {
      setError(`Rows must be a whole number from 1 to ${maxRows}.`);
      return;
    }
    if (!Number.isInteger(c) || c < 1 || c > maxCols) {
      setError(`Columns must be a whole number from 1 to ${maxCols}.`);
      return;
    }
    onInsert(r, c);
  };

  return (
    <div className="dialog-overlay">
      <form className="dialog" role="dialog" aria-modal="true" onSubmit={submit}>
        <h3>{title}</h3>

        <label className="link-field">
          <span>Number of Rows</span>
          <input
            type="number"
            min="1"
            max={maxRows}
            autoFocus
            value={rows}
            onChange={(e) => { setRows(e.target.value); setError(''); }}
          />
        </label>

        <label className="link-field">
          <span>Number of Columns</span>
          <input
            type="number"
            min="1"
            max={maxCols}
            value={cols}
            onChange={(e) => { setCols(e.target.value); setError(''); }}
          />
        </label>

        <div className="link-error">{error}</div>

        <div className="dialog-buttons">
          <button type="submit" className="dialog-primary">Insert</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

export default SpreadsheetInsertDialog;
