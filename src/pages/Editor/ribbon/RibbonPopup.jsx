import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

// A floating box placed under (or beside) an anchor element.
// It closes on: click outside, Escape, window resize, or scrolling something else.
// It is drawn on the page body, so the ribbon's own scrolling never clips it.
function RibbonPopup({ anchorRef, onClose, side = false, className = '', children }) {
  const ref = useRef(null);

  // Position it before the browser paints
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const pop = ref.current;
    if (!anchor || !pop) return;

    const a = anchor.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;

    let x = side ? a.right - 4 : a.left;
    let y = side ? a.top - 6 : a.bottom + 2;

    if (x + w > window.innerWidth - 8) x = Math.max(8, side ? a.left - w + 4 : window.innerWidth - w - 8);
    if (y + h > window.innerHeight - 8) y = Math.max(8, window.innerHeight - h - 8);

    pop.style.left = `${x}px`;
    pop.style.top = `${y}px`;
    pop.style.visibility = 'visible';
  }, [anchorRef, side]);

  useEffect(() => {
    const onDown = (e) => {
      // Clicks inside any popup (including a submenu) or on the anchor button are not "outside"
      if (e.target.closest && e.target.closest('.wo-pop')) return;
      if (anchorRef.current && anchorRef.current.contains(e.target)) return;
      onClose();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const onScroll = (e) => {
      if (ref.current && ref.current.contains(e.target)) return;
      onClose();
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
  }, [anchorRef, onClose]);

  return createPortal(
    <div
      ref={ref}
      className={`wo-pop wo-menu ${className}`}
      role="menu"
      style={{ left: 0, top: 0, visibility: 'hidden' }}
      // Keeps the text cursor inside the document while you click inside the popup
      onMouseDown={(e) => e.preventDefault()}
    >
      {children}
    </div>,
    document.body
  );
}

export default RibbonPopup;
