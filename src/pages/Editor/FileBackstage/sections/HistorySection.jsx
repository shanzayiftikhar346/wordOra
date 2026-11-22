import { useState, useEffect } from 'react';
import { documentStore } from '../../../../services/documentStore';
import { htmlToText } from '../../../../utils/helpers';
import './HistorySection.css';

const fmt = (iso) => new Date(iso).toLocaleString();

const SOURCE_LABELS = {
  manual: 'Saved',
  autosave: 'Autosaved',
  'before-restore': 'Kept before a restore',
};

// File > History: the earlier versions of the open document
function HistorySection({ doc, askConfirm, onRestored }) {
  const canUse = documentStore.capabilities.history;
  const docId = doc ? doc.id : null;

  const [versions, setVersions] = useState(null); // null = still loading
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [openId, setOpenId] = useState(null);
  const [previews, setPreviews] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!canUse || !docId) return undefined;

    let cancelled = false;

    documentStore.versions
      .list(docId)
      .then((list) => {
        if (!cancelled) {
          setVersions(list);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load the version history.');
      });

    return () => {
      cancelled = true;
    };
  }, [canUse, docId, reloadKey]);

  if (!doc) {
    return (
      <div className="fb-panel">
        <h1 className="fb-title">History</h1>
        <p className="fb-muted">No document is open.</p>
      </div>
    );
  }

  if (!canUse) {
    return (
      <div className="fb-panel">
        <h1 className="fb-title">History</h1>
        <div className="fb-card">
          <h3>Version history needs an account</h3>
          <p className="fb-muted">
            Earlier versions are stored on the WordOra server. Sign in to see and restore them.
          </p>
        </div>
      </div>
    );
  }

  const togglePreview = async (version) => {
    if (openId === version.id) {
      setOpenId(null);
      return;
    }

    setOpenId(version.id);
    if (previews[version.id] !== undefined) return;

    try {
      const full = await documentStore.versions.get(doc.id, version.id);
      const text = htmlToText(full.content).trim();
      setPreviews((current) => ({
        ...current,
        [version.id]: text ? text.slice(0, 2000) : '(This version is empty.)',
      }));
    } catch (err) {
      setPreviews((current) => ({
        ...current,
        [version.id]: err.message || 'Could not load this version.',
      }));
    }
  };

  const restore = async (version) => {
    const ok = await askConfirm({
      title: 'Restore this version?',
      message:
        `The document will go back to the version from ${fmt(version.createdAt)}. ` +
        'Changes you have not saved yet will be lost. The text that is saved now is kept in this list.',
      confirmLabel: 'Restore',
      cancelLabel: 'Cancel',
      danger: true,
    });
    if (!ok) return;

    setBusyId(version.id);
    setMessage('');
    setError('');

    try {
      const restored = await documentStore.versions.restore(doc.id, version.id);
      if (onRestored) onRestored(restored);
      setMessage('The version was restored.');
      setReloadKey((n) => n + 1);
    } catch (err) {
      setError(err.message || 'Could not restore this version.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fb-panel">
      <h1 className="fb-title">History</h1>

      {message && <p className="fb-success">{message}</p>}
      {error && (
        <p className="fb-error" role="alert">
          {error}
        </p>
      )}

      <div className="fb-card">
        <h3>Earlier versions</h3>
        <p className="fb-muted">
          WordOra keeps a version when you save, and about every 10 minutes while AutoSave is on.
          The newest 50 versions are kept.
        </p>

        <dl className="fb-kv">
          <dt>Current version saved</dt>
          <dd>{fmt(doc.modifiedAt)}</dd>
          <dt>Created</dt>
          <dd>{fmt(doc.createdAt)}</dd>
        </dl>
      </div>

      <div className="fb-card">
        {versions === null && !error && <p className="fb-muted">Loading versions…</p>}

        {versions !== null && versions.length === 0 && (
          <p className="fb-muted">
            There are no earlier versions yet. Save the document to create the first one.
          </p>
        )}

        {versions !== null && versions.length > 0 && (
          <ul className="hist-list">
            {versions.map((version) => (
              <li key={version.id} className="hist-item">
                <div className="hist-head">
                  <span className="hist-date">{fmt(version.createdAt)}</span>
                  <span className="hist-tag">{SOURCE_LABELS[version.source] || 'Saved'}</span>
                  <span className="hist-size">{version.size.toLocaleString()} characters</span>

                  <div className="hist-buttons">
                    <button className="fb-button" onClick={() => togglePreview(version)}>
                      {openId === version.id ? 'Hide' : 'Preview'}
                    </button>
                    <button
                      className="fb-primary"
                      disabled={busyId !== null}
                      onClick={() => restore(version)}
                    >
                      {busyId === version.id ? 'Restoring…' : 'Restore'}
                    </button>
                  </div>
                </div>

                {openId === version.id && (
                  <pre className="hist-preview">
                    {previews[version.id] === undefined ? 'Loading…' : previews[version.id]}
                  </pre>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default HistorySection;
