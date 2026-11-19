import { useRef, useState } from 'react';
import RibbonIcon from './RibbonIcon';
import RibbonMenu from './RibbonMenu';
import RibbonPopup from './RibbonPopup';

// Little circle that grows from the click point (like the WebXcel ribbon)
function ripple(e) {
  const button = e.currentTarget;
  const r = button.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 1.6;
  const span = document.createElement('span');
  span.className = 'wo-rip';
  span.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  button.appendChild(span);
  setTimeout(() => span.remove(), 650);
}

// The one button used everywhere in the ribbon.
//
//   size      'big' (icon above label), 'small' (default) or 'tiny' (icon only, narrow)
//   icon      name from RibbonIcon.jsx
//   label     text (always shown on big buttons; on others only with showLabel)
//   tip       tooltip text (defaults to the label)
//   active    shows the button as pressed (for toggles like Bold)
//   toggle    set together with active, so screen readers know it is a toggle
//   disabled  feature not built yet: dimmed, and the tooltip says "Not available yet"
//   loading   temporarily busy (dimmed, ignores clicks, normal tooltip)
//   onClick   what to do when clicked
//   menu      array (or function returning an array) of menu items -> shows a dropdown arrow
//   popup     function(close) returning custom popup content -> also shows a dropdown arrow
//   split     with menu/popup: clicking the main part runs onClick, the arrow opens the dropdown
//
// onMouseDown calls preventDefault so the text selection stays inside the Quill editor.
function RibbonButton({
  size = 'small', icon, label, tip, active = false, toggle = false,
  disabled = false, loading = false, onClick, menu, popup, split = false,
  showLabel = false, wide = false
}) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const hasDrop = Boolean(menu || popup);
  const name = tip || label || '';

  let tipText = tip || (size === 'big' ? '' : label || '');
  if (disabled) tipText = `${name} – Not available yet`;

  const handleClick = (e) => {
    if (disabled || loading) return;

    if (hasDrop) {
      const onArrow = Boolean(e.target.closest && e.target.closest('.wo-caret'));
      if (split && !onArrow && onClick) {
        setOpen(false);
        onClick(e);
        return;
      }
      setOpen((value) => !value);
      return;
    }

    if (onClick) onClick(e);
  };

  const classes = [
    'wo-btn', size,
    active ? 'on' : '',
    disabled ? 'is-disabled' : '',
    loading ? 'is-loading' : '',
    open ? 'open' : '',
    wide ? 'wide' : ''
  ].filter(Boolean).join(' ');

  const close = () => setOpen(false);
  const items = typeof menu === 'function' ? menu() : menu;

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={classes}
        data-tip={tipText || undefined}
        aria-label={name}
        aria-pressed={toggle ? active : undefined}
        aria-disabled={disabled || undefined}
        aria-haspopup={hasDrop || undefined}
        aria-expanded={hasDrop ? open : undefined}
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => { if (!disabled && !loading) ripple(e); }}
        onClick={handleClick}
      >
        {icon && <RibbonIcon name={icon} size={size === 'big' ? 28 : 16} />}
        {(size === 'big' || showLabel) && label && <span className="wo-label">{label}</span>}
        {hasDrop && <RibbonIcon name="chevron" size={10} className="wo-caret" />}
      </button>

      {open && hasDrop && (
        items
          ? <RibbonMenu anchorRef={ref} items={items} onClose={close} />
          : <RibbonPopup anchorRef={ref} onClose={close}>{popup(close)}</RibbonPopup>
      )}
    </>
  );
}

// A small checkbox with text (Ruler, Gridlines, ...)
export function RibbonCheck({ label, checked = false, onChange, disabled = false }) {
  return (
    <label
      className={`wo-chk${disabled ? ' is-disabled' : ''}`}
      data-tip={disabled ? `${label} – Not available yet` : undefined}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => { if (onChange) onChange(e.target.checked); }}
      />
      <span>{label}</span>
    </label>
  );
}

export default RibbonButton;
