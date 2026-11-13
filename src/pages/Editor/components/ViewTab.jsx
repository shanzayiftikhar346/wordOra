import { Minus, Plus, RotateCcw } from 'lucide-react';

function ViewTab({ zoom, setZoom, changeZoom }) {
  return (
    <div className="ribbon-group">
      <div className="ribbon-controls">
        <button onClick={() => changeZoom(-10)}>
          <Minus size={17} /> Zoom Out
        </button>
        <button onClick={() => changeZoom(10)}>
          <Plus size={17} /> Zoom In
        </button>
        <button onClick={() => setZoom(100)}>
          <RotateCcw size={16} /> 100%
        </button>
      </div>
      <span className="ribbon-group-label">Zoom ({zoom}%)</span>
    </div>
  );
}

export default ViewTab;