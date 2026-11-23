import { X } from 'lucide-react';
import './StatusBanner.css';

// A short message at the top of a page (for example "Could not save")
function StatusBanner({ message, onClose }) {
  if (!message) return null;

  return (
    <div className="wo-banner" role="alert">
      <span>{message}</span>
      {onClose && (
        <button type="button" className="wo-banner-close" onClick={onClose} aria-label="Dismiss">
          <X size={15} />
        </button>
      )}
    </div>
  );
}

export default StatusBanner;
