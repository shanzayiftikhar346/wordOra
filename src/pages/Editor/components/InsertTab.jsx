import { Table, Image, Link, MessageSquare } from 'lucide-react';

function InsertTab() {
  return (
    <>
      <div className="ribbon-group">
        <div className="ribbon-controls">
          <button><Table size={20} /><span>Table</span></button>
          <button><Image size={20} /><span>Pictures</span></button>
          <button><Link size={20} /><span>Link</span></button>
        </div>
        <span className="ribbon-group-label">Illustrations</span>
      </div>

      <div className="ribbon-divider"></div>

      <div className="ribbon-group">
        <div className="ribbon-controls">
          <button><MessageSquare size={20} /><span>Comment</span></button>
        </div>
        <span className="ribbon-group-label">Comments</span>
      </div>
    </>
  );
}

export default InsertTab;