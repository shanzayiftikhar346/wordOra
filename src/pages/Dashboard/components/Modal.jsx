import { useEffect } from 'react';
import { X } from 'lucide-react';

function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="dash-overlay" onClick={onClose}>
      <div
        className={`dash-modal ${wide ? 'wide' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dash-modal-head">
          <h3>{title}</h3>
          <button className="dash-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="dash-modal-body">{children}</div>
      </div>
    </div>
  );
}

export default Modal;