// A normal browser dropdown, styled like the other ribbon controls.
// Pass <option> elements as children, exactly like a plain <select>.
//   className  'fam' (wide, for fonts), 'siz' (narrow, for sizes) or 'case'
function RibbonSelect({ value, onChange, tip, className = '', children }) {
  return (
    <select
      className={`wo-select ${className}`}
      value={value}
      onChange={onChange}
      data-tip={tip}
      aria-label={tip}
    >
      {children}
    </select>
  );
}

export default RibbonSelect;