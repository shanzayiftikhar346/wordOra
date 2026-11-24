import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// A small menu opened with a right-click on the grid (or the "Rows & columns" button).
// items: [{ label, onClick, danger?, disabled? } | { divider: true }]
function SheetContextMenu({ x, y, items, onClose }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: x, top: y });

  // the newest onClose, without restarting the listeners below every time the parent renders
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  // keep the menu inside the window
  useLayoutEffect(() => {
    const box = ref.current && ref.current.getBoundingClientRect();
    if (!box) return;
    const margin = 8;
    setPos({
      left: Math.max(margin, Math.min(x, window.innerWidth - box.width - margin)),
      top: Math.max(margin, Math.min(y, window.innerHeight - box.height - margin)),
    });
  }, [x, y]);

  useEffect(() => {
    const first = ref.current && ref.current.querySelector('button:not([disabled])');
    if (first) first.focus();

    const close = (e) => {
      if (ref.current && ref.current.contains(e.target)) return;
      closeRef.current();
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
      }
    };
    const dismiss = () => closeRef.current();
    document.addEventListener('mousedown', close, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', dismiss, true);
    return () => {
      document.removeEventListener('mousedown', close, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('scroll', dismiss, true);
    };
  }, []);

  const onKeyDown = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const buttons = Array.from(ref.current.querySelectorAll('button:not([disabled])'));
    const at = buttons.indexOf(document.activeElement);
    const next = e.key === 'ArrowDown' ? at + 1 : at - 1;
    buttons[(next + buttons.length) % buttons.length].focus();
  };

  return createPortal(
    <div
      ref={ref}
      className="wo-sheet-menu"
      role="menu"
      style={{ left: pos.left, top: pos.top }}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((item, index) =>
        item.divider ? (
          <div key={index} className="wo-sheet-menu-divider" role="separator" />
        ) : (
          <button
            key={index}
            type="button"
            role="menuitem"
            className={'wo-sheet-menu-item' + (item.danger ? ' danger' : '')}
            disabled={item.disabled}
            onClick={item.onClick}
          >
            {item.label}
          </button>
        )
      )}
    </div>,
    document.body
  );
}

export default SheetContextMenu;
