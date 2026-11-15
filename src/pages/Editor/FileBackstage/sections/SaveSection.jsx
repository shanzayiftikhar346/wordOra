const fmt = (iso) => new Date(iso).toLocaleString();

function SaveSection({ result, doc, onBack, onRetry }) {
  return (
    <div className="fb-panel">
      <h1 className="fb-title">Save</h1>

      {result && result.status === 'success' && (
        <div className="fb-card">
          <h3>Document saved</h3>
          <p className="fb-success">
            {doc ? `"${doc.title}"` : 'Your document'} was saved at{' '}
            {result.at.toLocaleTimeString()}.
          </p>
          {doc && (
            <dl className="fb-kv">
              <dt>Last modified</dt>
              <dd>{fmt(doc.modifiedAt)}</dd>
            </dl>
          )}
          <button className="fb-primary" onClick={onBack}>Back to document</button>
        </div>
      )}

      {result && result.status === 'error' && (
        <div className="fb-card">
          <h3>Could not save</h3>
          <p className="fb-error" role="alert">
            Your document was not saved. Your changes are still open in the editor. Check that
            your browser allows local storage, then try again.
          </p>
          <div className="fb-actions">
            <button className="fb-primary" onClick={onRetry}>Try again</button>
            <button className="fb-button" onClick={onBack}>Back to document</button>
          </div>
        </div>
      )}

      {result && result.status === 'unavailable' && (
        <div className="fb-card">
          <h3>Saving isn't available here</h3>
          <p className="fb-muted">This page isn't connected to the editor's save function.</p>
        </div>
      )}
    </div>
  );
}

export default SaveSection;