function LayoutTab() {
  return (
    <div className="ribbon-group">
      <div className="ribbon-controls">
        <button><span>Margins</span></button>
        <button><span>Orientation</span></button>
        <button><span>Size</span></button>
      </div>
      <span className="ribbon-group-label">Page Setup</span>
    </div>
  );
}

export default LayoutTab;