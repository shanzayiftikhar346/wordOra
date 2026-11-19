import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// A dropdown that opens under a ribbon button (like the menus in WebXcel).
//
//   anchor    { left, top, bottom } of the button that opened it (from getBoundingClientRect)
//   onClose   called on outside click, Esc, resize or scroll
//   className extra class, e.g. "wo-hl" for the highlight menu
//
// It is drawn on the page body, so the ribbon's scrolling area cannot clip it.
// Mouse presses inside it do not move focus, so the text selection in the editor is kept.
// A button that opens the menu should carry data-menu-toggle="true" so that clicking it
// again closes the menu instead of closing and instantly reopening it.

function RibbonMenu({ anchor, onClose, className = '', children }) {
  const menuRef = useRef(null);
  const [position, setPosition] = useState({ left: anchor.left, top: anchor.bottom + 4 });

  // Keep the menu on screen: shift it left, or open it upwards when there is no room below
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;

    const left = Math.max(8, Math.min(anchor.left, window.innerWidth - menu.offsetWidth - 8));
    const below = anchor.bottom + 4;
    const top = below + menu.offsetHeight > window.innerHeight - 8
      ? Math.max(8, anchor.top - menu.offsetHeight - 4)
      : below;

    setPosition({ left, top });
  }, [anchor]);

  // Close on outside click, Esc, resize, or when something scrolls
  useEffect(() => {
    const inside = (target) => menuRef.current && menuRef.current.contains(target);

    const onDown = (e) => {
      if (inside(e.target)) return;
      if (e.target.closest && e.target.closest('[data-menu-toggle]')) return;
      onClose();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const onScroll = (e) => {
      if (!inside(e.target)) onClose();
    };

    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onScroll, true);

    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={menuRef}
      className={`wo-menu ${className}`.trim()}
      style={{ left: position.left, top: position.top }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {children}
    </div>,
    document.body
  );
}

// One row in a menu
export function MenuItem({ icon: Icon, onClick, disabled = false, children }) {
  return (
    <button type="button" className="wo-menu-item" disabled={disabled} onClick={onClick}>
      {Icon && <Icon size={16} strokeWidth={1.7} />}
      {children}
    </button>
  );
}

// A thin line between groups of rows
export function MenuSeparator() {
  return <div className="wo-menu-sep" role="separator"></div>;
}

export default RibbonMenu;
