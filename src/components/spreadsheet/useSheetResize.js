import { useEffect, useState } from 'react';
import manager from './CellReferenceManager';
import { computeResize, sizeToStyle } from './sheetSize';

// What happens when a spreadsheet is a "selected object" in the document page: handles appear
// on its edges and corners and dragging them changes its size.
//
// - A click on the frame of the box or on an empty part of its title bar selects the object.
//   A click inside the grid, formula bar or formatting row goes to the cells as usual and
//   hides the handles. So does a click anywhere outside, or Escape.
// - While dragging, the new size is kept here (so only this component redraws). It is saved
//   to the sheet once, when the mouse button is released.
// - Pointer movements are divided by the scale of the page (zoom), so the edge stays under the mouse.
//
// boxRef: ref of the box element (created by the component, which puts it on the element)
// stored: { width, height, offsetX, offsetY } as saved with the sheet
export default function useSheetResize(sheetId, stored, boxRef) {
  const [selected, setSelected] = useState(false);
  const [live, setLive] = useState(null); // size while a handle is being dragged
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!selected) return undefined;

    const onDown = (e) => {
      const box = boxRef.current;
      const inside = box && box.contains(e.target);
      const inContent = inside && e.target.closest('.wo-sheet-scroll, .wo-fbar, .wo-fmt-bar');
      if (!inside || inContent) setSelected(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setSelected(false);
    };

    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [selected, boxRef]);

  // pointer down on the box itself (its frame) or on an empty part of the title bar
  const onBoxPointerDown = (e) => {
    if (e.button !== 0) return;
    const onFrame = e.target === e.currentTarget;
    const onTitle = e.target.closest('.wo-sheet-title') && !e.target.closest('input, button, select');
    if (onFrame || onTitle) setSelected(true);
  };

  const startResize = (dir) => (e) => {
    const box = boxRef.current;
    if (!box || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    // the real, measured size; and how much the page is scaled (zoom)
    const scale = box.offsetWidth ? box.getBoundingClientRect().width / box.offsetWidth : 1;
    const parentWidth = box.parentElement ? box.parentElement.clientWidth : box.offsetWidth;
    const start = {
      width: box.offsetWidth,
      height: box.offsetHeight,
      offsetX: stored.offsetX || 0,
      offsetY: stored.offsetY || 0,
    };
    const x0 = e.clientX;
    const y0 = e.clientY;
    const handle = e.currentTarget;
    let latest = null;

    handle.setPointerCapture(e.pointerId);
    setDragging(true);

    const move = (ev) => {
      latest = computeResize(dir, start, (ev.clientX - x0) / scale, (ev.clientY - y0) / scale, parentWidth);
      setLive(latest);
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      if (latest) manager.setSize(sheetId, latest);
      setLive(null);
      setDragging(false);
    };

    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };

  const size = live || stored;

  return {
    selected,
    dragging,
    hasHeight: Boolean(size && size.height),
    style: sizeToStyle(size),
    onBoxPointerDown,
    startResize,
  };
}
