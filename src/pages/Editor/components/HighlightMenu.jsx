import RibbonMenu, { MenuItem } from '../ribbon/RibbonMenu';

// The 15 highlight colours of the Word reference, in the same 5 x 3 order
const HIGHLIGHT_COLORS = [
  ['#ffff00', 'Yellow'], ['#00ff00', 'Bright Green'], ['#00ffff', 'Turquoise'], ['#ff00ff', 'Pink'], ['#0000ff', 'Blue'],
  ['#ff0000', 'Red'], ['#000080', 'Dark Blue'], ['#008080', 'Teal'], ['#008000', 'Green'], ['#800080', 'Violet'],
  ['#800000', 'Dark Red'], ['#808000', 'Dark Yellow'], ['#808080', 'Gray 50%'], ['#c0c0c0', 'Gray 25%'], ['#000000', 'Black']
];

// "High-contrast only" keeps the colours where black text is still easy to read
// (contrast ratio of at least 4.5 : 1, the usual accessibility minimum)
const MIN_CONTRAST = 4.5;

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrastWithBlack = (hex) => (luminance(hex) + 0.05) / 0.05;

// Props:
//   anchor                 where to open (rectangle of the highlight button)
//   current                the colour the highlight button is currently set to
//   highContrast           whether "High-contrast only" is on
//   onToggleHighContrast   flips it
//   onPick(value)          a colour such as '#ffff00', or false for "No Color"
//   onStop                 "Stop Highlighting"
//   onClose                close the menu
function HighlightMenu({ anchor, current, highContrast, onToggleHighContrast, onPick, onStop, onClose }) {
  const colors = highContrast
    ? HIGHLIGHT_COLORS.filter(([hex]) => contrastWithBlack(hex) >= MIN_CONTRAST)
    : HIGHLIGHT_COLORS;

  return (
    <RibbonMenu anchor={anchor} onClose={onClose} className="wo-hl">

      <div className="wo-hl-toggle">
        <span>High-contrast only</span>
        <button
          type="button"
          role="switch"
          aria-checked={highContrast}
          className={`wo-switch ${highContrast ? 'on' : ''}`}
          onClick={onToggleHighContrast}
        >
          <span className="wo-switch-knob"></span>
          <span className="wo-switch-text">{highContrast ? 'On' : 'Off'}</span>
        </button>
      </div>

      <div className="wo-hl-grid">
        {colors.map(([hex, name]) => (
          <button
            key={hex}
            type="button"
            className={`wo-swatch ${hex === current ? 'selected' : ''}`}
            style={{ backgroundColor: hex }}
            title={name}
            aria-label={name}
            onClick={() => onPick(hex)}
          />
        ))}
      </div>

      <MenuItem onClick={() => onPick(false)}>
        <span className="wo-hl-none"></span>
        No Color
      </MenuItem>

      <MenuItem onClick={onStop}>Stop Highlighting</MenuItem>

    </RibbonMenu>
  );
}

export default HighlightMenu;
