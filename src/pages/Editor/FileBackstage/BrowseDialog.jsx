import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { FORMATS } from '../../../utils/fileExport';

function BrowseDialog({ defaultName, onSave, onClose }) {
  const [name, setName] = useState(defaultName);
  const [format, setFormat] = useState('docx');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    const result = await onSave(format, name);
    setBusy(false);
    if (result.ok) onClose();
    else if (result.error) setError(result.error);
  };

  return (
    <div className="fb-overlay" onClick={() => !busy && onClose()}>
      <form
        className="fb-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="browse-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <div className="fb-modal-head">
          <h3 id="browse-title">Save As</h3>
          <button
            type="button"
            className="fb-modal-close"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="fb-modal-body">
          <div className="fb-field">
            <label htmlFor="browse-name">Document name</label>
            <input
              id="browse-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div className="fb-field">
            <label htmlFor="browse-format">File format</label>
            <select
              id="browse-format"
              className="fb-select"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              {Object.entries(FORMATS).map(([id, f]) => (
                <option key={id} value={id}>{f.label}</option>
              ))}
            </select>
          </div>

          <p className="fb-muted">
            The extension is added for you. The file goes to your browser's download location.
          </p>
          {error && <p className="fb-error" role="alert">{error}</p>}
        </div>

        <div className="fb-modal-actions">
          <button type="button" className="fb-button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="fb-primary" disabled={busy}>
            {busy ? (
              <>
                <span className="fb-spinner" /> Saving…
              </>
            ) : (
              'Save'
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default BrowseDialog;