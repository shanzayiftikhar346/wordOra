// Modal.jsx — a generic dialog that reuses the existing .dialog-overlay / .dialog styles.
// Use it for dialogs that need more than FieldDialog's simple form fields
// (lists, tables, results panels).
import { useEffect } from 'react';

function Modal({ title, width = 520, children, buttons, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose && onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="dialog-overlay">
      <div className="dialog wo-modal" role="dialog" aria-modal="true" style={{ width }}>
        <h3>{title}</h3>
        <div className="wo-modal-body">{children}</div>
        <div className="dialog-buttons">
          {buttons || (
            <button type="button" className="dialog-primary" onClick={onClose}>
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// A row inside a popup menu (used by ribbon dropdowns).
export function MenuItem({ children, onClick, active, disabled, hint }) {
  return (
    <button
      type="button"
      className={'wo-menu-item' + (active ? ' active' : '')}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      <span className="wo-menu-check">{active ? '✓' : ''}</span>
      <span className="wo-menu-label">{children}</span>
      {hint ? <span className="wo-menu-hint">{hint}</span> : null}
    </button>
  );
}

export function MenuList({ children }) {
  return <div className="wo-menu-list">{children}</div>;
}

export function MenuSeparator() {
  return <div className="wo-menu-sep" />;
}

export default Modal;
