// A grid of preview cards (used for the Styles group).
export function RibbonGallery({ columns = 4, children }) {
  return (
    <div className="wo-gallery" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
      {children}
    </div>
  );
}

// One card in a gallery. "variant" picks the preview look: 'h1', 'h2', 'h3', 'title', 'subtitle'.
export function GalleryItem({ label, tip, variant = '', active = false, disabled = false, onClick }) {
  const name = tip || label;
  return (
    <button
      type="button"
      className={`wo-gitem ${variant}${active ? ' on' : ''}${disabled ? ' is-disabled' : ''}`}
      data-tip={disabled ? `${name} – Not available yet` : name}
      aria-label={name}
      aria-pressed={active}
      aria-disabled={disabled || undefined}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => { if (!disabled && onClick) onClick(); }}
    >
      {label}
    </button>
  );
}