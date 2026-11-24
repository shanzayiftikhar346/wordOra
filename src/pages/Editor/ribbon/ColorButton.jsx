import { useRef, useState } from 'react';
import RibbonIcon from './RibbonIcon';
import RibbonPopup from './RibbonPopup';
import { PALETTE } from './colorPalette';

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
