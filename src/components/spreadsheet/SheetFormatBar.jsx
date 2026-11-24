import { NUMBER_FORMATS, FONT_SIZES, numFmtToChoice, choiceToChanges } from './cellFormat';

// The formatting row of a spreadsheet: bold, italic, underline, colors, alignment, wrap,
// font size and number format. It only reports what the person chose (onChange gets an
// object such as { b: true }); the spreadsheet applies it to the selected cells.
//   fmt: the format of the active cell, or null
function SheetFormatBar({ fmt, onChange, onClear }) {
  const current = fmt || {};
  // keep the focus where it is when a button is pressed
  const keepFocus = (e) => e.preventDefault();

  const toggle = (key, label, text, extraClass = '') => (
    <button
      type="button"
      className={'wo-fmt-btn ' + extraClass + (current[key] ? ' on' : '')}
      aria-pressed={Boolean(current[key])}
      title={label}
      aria-label={label}
      onMouseDown={keepFocus}
      onClick={() => onChange({ [key]: !current[key] })}
    >
      {text}
    </button>
  );

  const align = (value, label, text) => (
    <button
      type="button"
      className={'wo-fmt-btn' + (current.align === value ? ' on' : '')}
      aria-pressed={current.align === value}
      title={label}
      aria-label={label}
      onMouseDown={keepFocus}
      onClick={() => onChange({ align: current.align === value ? null : value })}
    >
      {text}
    </button>
  );

  const decimals = (delta) => {
    const now = current.decimals ?? (current.numFmt ? 2 : 0);
    const next = Math.max(0, Math.min(10, now + delta));
    onChange({ numFmt: current.numFmt || 'number', decimals: next });
  };

  return (
    <div className="wo-fmt-bar" role="toolbar" aria-label="Cell formatting">
      <select
        className="wo-fmt-select"
        aria-label="Number format"
        title="Number format"
        value={numFmtToChoice(current)}
        onChange={(e) => onChange(choiceToChanges(e.target.value))}
      >
        {NUMBER_FORMATS.map((f) => (
          <option key={f.id} value={f.id}>{f.label}</option>
        ))}
      </select>

      <button type="button" className="wo-fmt-btn" title="Fewer decimal places" aria-label="Fewer decimal places"
        onMouseDown={keepFocus} onClick={() => decimals(-1)}>.0</button>
      <button type="button" className="wo-fmt-btn" title="More decimal places" aria-label="More decimal places"
        onMouseDown={keepFocus} onClick={() => decimals(1)}>.00</button>

      <span className="wo-fmt-sep" aria-hidden="true" />

      {toggle('b', 'Bold', 'B', 'bold')}
      {toggle('i', 'Italic', 'I', 'italic')}
      {toggle('u', 'Underline', 'U', 'underline')}

      <label className="wo-fmt-color" title="Text color">
        <span aria-hidden="true" style={{ borderBottomColor: current.color || '#000000' }}>A</span>
        <input type="color" aria-label="Text color" value={current.color || '#000000'}
          onChange={(e) => onChange({ color: e.target.value })} />
      </label>
      <label className="wo-fmt-color" title="Cell background color">
        <span aria-hidden="true" className="fill" style={{ background: current.bg || '#ffffff' }}>&nbsp;</span>
        <input type="color" aria-label="Cell background color" value={current.bg || '#ffffff'}
          onChange={(e) => onChange({ bg: e.target.value })} />
      </label>

      <span className="wo-fmt-sep" aria-hidden="true" />

      {align('left', 'Align left', '⇤')}
      {align('center', 'Align center', '↔')}
      {align('right', 'Align right', '⇥')}
      {toggle('wrap', 'Wrap text', '↵')}

      <select
        className="wo-fmt-select narrow"
        aria-label="Font size"
        title="Font size"
        value={current.size || ''}
        onChange={(e) => onChange({ size: e.target.value ? Number(e.target.value) : null })}
      >
        <option value="">Size</option>
        {FONT_SIZES.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>

      <button type="button" className="wo-fmt-btn text" title="Remove formatting from the selected cells"
        onMouseDown={keepFocus} onClick={onClear}>Clear</button>
    </div>
  );
}

export default SheetFormatBar;
