// FormulaBar.jsx — shows the selected cell reference and edits its value / formula.

function FormulaBar({ address, value, onChange, onCommit, onCancel, onFocus, onBlur }) {
  return (
    <div className="wo-fbar" onBlur={onBlur}>
      <div className="wo-fbar-ref" title="Selected cell">{address}</div>
      <span className="wo-fbar-fx">fx</span>
      <input
        className="wo-fbar-input"
        type="text"
        spellCheck={false}
        value={value}
        placeholder="Type a value or a formula such as =A1+B1"
        onFocus={onFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onCommit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
          }
        }}
      />
    </div>
  );
}

export default FormulaBar;
