// The eight handles around a selected spreadsheet: four edges and four corners.
const HANDLES = [
  ['n', 'Resize from the top edge'],
  ['s', 'Resize from the bottom edge'],
  ['e', 'Resize from the right edge'],
  ['w', 'Resize from the left edge'],
  ['nw', 'Resize from the top left corner'],
  ['ne', 'Resize from the top right corner'],
  ['sw', 'Resize from the bottom left corner'],
  ['se', 'Resize from the bottom right corner'],
];

function SheetResizeHandles({ onStart }) {
  return (
    <>
      {HANDLES.map(([dir, label]) => (
        <div
          key={dir}
          className={`wo-resize wo-resize-${dir}`}
          title={label}
          aria-label={label}
          role="separator"
          data-resize={dir}
          onPointerDown={onStart(dir)}
        />
      ))}
    </>
  );
}

export default SheetResizeHandles;
