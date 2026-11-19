import { useEffect } from 'react';

function ConfirmDialog({
  title,
  message,
  confirmLabel = 'OK',
  cancelLabel = 'Cancel',
  danger = false,
  onAnswer,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onAnswer(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onAnswer]);

  return (
    <div className="fb-overlay fb-overlay-top" onClick={() => onAnswer(false)}>
      <div
        className="fb-modal fb-confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fb-modal-body">
          <h3 id="confirm-title">{title}</h3>
          <p id="confirm-message" className="fb-muted">{message}</p>
        </div>
        <div className="fb-modal-actions">
          <button className="fb-button" onClick={() => onAnswer(false)}>
            {cancelLabel}
          </button>
          <button
            className={danger ? 'fb-danger' : 'fb-primary'}
            onClick={() => onAnswer(true)}
            autoFocus
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;