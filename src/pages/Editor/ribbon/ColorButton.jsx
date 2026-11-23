import { useRef, useState } from 'react';
import RibbonIcon from './RibbonIcon';
import RibbonPopup from './RibbonPopup';

// 60 colours, 10 per row (the WebXcel palette)
export const PALETTE = [
  '#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#d9d9d9', '#efefef', '#f3f3f3', '#ffffff',
  '#980000', '#ff0000', '#ff9900', '#ffff00', '#00ff00', '#00ffff', '#4a86e8', '#0000ff', '#9900ff', '#ff00ff',
  '#e6b8af', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#cfe2f3', '#d9d2e9', '#ead1dc',
  '#dd7e6b', '#ea9999', '#f9cb9c', '#ffe599', '#b6d7a8', '#a2c4c9', '#a4c2f4', '#9fc5e8', '#b4a7d6', '#d5a6bd',
  '#cc4125', '#e06666', '#f6b26b', '#ffd966', '#93c47d', '#76a5af', '#6d9eeb', '#6fa8dc', '#8e7cc3', '#c27ba0',
  '#a61c00', '#cc0000', '#e69138', '#f1c232', '#6aa84f', '#45818e', '#3c78d8', '#3d85c6', '#674ea7', '#a64d79'
];

// A split colour button: the main part applies the colour shown in its bar,
// the right-hand arrow part opens a palette.
//   color         the current colour (shown in the bar under the icon)
//   onPick(hex)   called with the chosen colour
//   onBeforeOpen  optional, called on mouse-down
function ColorButton({ icon, tip, color, onPick, onBeforeOpen }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);

  const close = () => setOpen(false);

  const handleClick = (e) => {
    // The right 18px of the button count as the arrow (the arrow icon itself is tiny)
    const box = e.currentTarget.getBoundingClientRect();
    const onArrow = e.clientX > box.right - 18;

    if (onArrow) {
      setOpen((value) => !value);
    } else {
      setOpen(false);
      onPick(color);
    }
  };

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={`wo-btn small wo-colorbtn${open ? ' open' : ''}`}
        data-tip={tip}
        aria-label={tip}
        aria-haspopup="true"
        aria-expanded={open}
        onMouseDown={(e) => {
          e.preventDefault();          // keep the text selection in the editor
          if (onBeforeOpen) onBeforeOpen();
        }}
        onClick={handleClick}
      >
        <RibbonIcon name={icon} size={16} />
        <span className="wo-cbar" style={{ background: color }} />
        <RibbonIcon name="chevron" size={10} className="wo-caret" />
      </button>

      {open && (
        <RibbonPopup anchorRef={ref} onClose={close} className="wo-colorpop">
          <div className="wo-palette">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                className={`wo-sw${c.toLowerCase() === String(color).toLowerCase() ? ' on' : ''}`}
                style={{ background: c }}
                data-tip={c}
                aria-label={c}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onPick(c); close(); }}
              />
            ))}
          </div>

          {/* The browser's own colour picker. Its mouse-down must NOT be blocked. */}
          <label className="wo-sw-more" onMouseDown={(e) => e.stopPropagation()}>
            <RibbonIcon name="palette" size={15} />
            <span>More colors…</span>
            <input type="color" value={color} onChange={(e) => onPick(e.target.value)} />
          </label>
        </RibbonPopup>
      )}
    </>
  );
}

export default ColorButton;
