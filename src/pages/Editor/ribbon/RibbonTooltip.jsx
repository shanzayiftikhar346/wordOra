import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// One dark tooltip for the whole ribbon (like #tip in WebXcel).
// It listens for any element inside .wo-ribbon that has a data-tip attribute.
// It is drawn on the page body, so the ribbon's scrolling area cannot clip it.

const SHOW_DELAY = 350;
const HALF_WIDTH = 140;   // half of the widest tooltip, used to keep it on screen

function RibbonTooltip() {
  const [tip, setTip] = useState(null);   // null or { text, left, top }

  useEffect(() => {
    let timer = null;

    const hide = () => {
      clearTimeout(timer);
      setTip(null);
    };

    const onOver = (e) => {
      const el = e.target.closest && e.target.closest('.wo-ribbon [data-tip]');
      if (!el) return;

      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!el.isConnected) return;
        const rect = el.getBoundingClientRect();
        const center = rect.left + rect.width / 2;
        setTip({
          text: el.getAttribute('data-tip'),
          left: Math.min(Math.max(center, HALF_WIDTH), window.innerWidth - HALF_WIDTH),
          top: rect.bottom + 8
        });
      }, SHOW_DELAY);
    };

    const onOut = (e) => {
      const el = e.target.closest && e.target.closest('.wo-ribbon [data-tip]');
      if (el) hide();
    };

    document.addEventListener('mouseover', onOver);
    document.addEventListener('mouseout', onOut);
    document.addEventListener('mousedown', hide);
    document.addEventListener('scroll', hide, true);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('mouseout', onOut);
      document.removeEventListener('mousedown', hide);
      document.removeEventListener('scroll', hide, true);
    };
  }, []);

  if (!tip) return null;

  return createPortal(
    <div className="wo-tip" role="tooltip" style={{ left: tip.left, top: tip.top }}>
      {tip.text}
    </div>,
    document.body
  );
}

export default RibbonTooltip;
