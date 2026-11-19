const fmt = (iso) => new Date(iso).toLocaleString();

function HistorySection({ doc }) {
  return (
    <div className="fb-panel">
      <h1 className="fb-title">History</h1>

      <div className="fb-card">
        <h3>Version history isn't available yet</h3>
        <p className="fb-muted">
          WordOra currently keeps only the latest saved version of each document, so there are
          no earlier versions to show or restore. Version history will be added when the server
          can store versions.
        </p>

        {doc && (
          <dl className="fb-kv">
            <dt>Current version saved</dt>
            <dd>{fmt(doc.modifiedAt)}</dd>
            <dt>Created</dt>
            <dd>{fmt(doc.createdAt)}</dd>
          </dl>
        )}
      </div>
    </div>
  );
}

export default HistorySection;