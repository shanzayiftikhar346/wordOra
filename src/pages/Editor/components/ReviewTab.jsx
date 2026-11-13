import { MessageSquare } from 'lucide-react';

function ReviewTab() {
  return (
    <div className="ribbon-group">
      <div className="ribbon-controls">
        <button><MessageSquare size={18} /><span>New Comment</span></button>
        <button><span>Spelling</span></button>
      </div>
      <span className="ribbon-group-label">Proofing</span>
    </div>
  );
}

export default ReviewTab;