import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiRequest } from '../../services/apiClient';
import { toExportHtml } from '../../utils/quillHtml';
import { formatDate } from '../../utils/helpers';
import { extractDesign } from '../../components/pageDesign/pageDesign';
// import SharedPages, { buildSharedPages } from './SharedPages';
import SharedPages from './SharedPages';
import { buildSharedPages } from './sharedPagesUtils';
import './SharedDocument.css';

// A read-only page for a document that its owner shared by link: /shared/:token
// Anyone with the link can open it. Nobody can edit it here.
function SharedDocument() {
  const { token } = useParams();
  const [state, setState] = useState({ status: 'loading', document: null, message: '' });

  useEffect(() => {
    let cancelled = false;

    apiRequest(`/shared/${encodeURIComponent(token)}`)
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', document: data.document, message: '' });
      })
      .catch((error) => {
        if (!cancelled) setState({ status: 'error', document: null, message: error.message });
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const doc = state.document;
  // Turns the editor's classes into plain styles, so the text looks the same here
  const html = useMemo(() => (doc ? toExportHtml(doc.content) : ''), [doc]);

  // If the owner's page design came with the document (it is saved inside the content), show
  // the document as real pages with that design. Otherwise (or if that fails) the plain view.
  const pagination = useMemo(() => {
    if (!doc) return null;
    const stored = extractDesign(doc.content);
    return stored.design ? buildSharedPages(stored.html, stored.design, doc.page) : null;
  }, [doc]);

  return (
    <div className="sd-root">
      <header className="sd-header">
        <span className="sd-logo">W</span>
        <span className="sd-brand">WordOra</span>
        <span className="sd-badge">Shared document · read only</span>
      </header>

      {state.status === 'loading' && (
        <div className="sd-message">
          <p>Loading the document…</p>
        </div>
      )}

      {state.status === 'error' && (
        <div className="sd-message">
          <h2>This document is not available</h2>
          <p>{state.message || 'The link is not valid, or the owner turned it off.'}</p>
          <a href="/login">Go to WordOra</a>
        </div>
      )}

      {state.status === 'ready' && doc && (
        <main className="sd-main">
          <div className="sd-title">{doc.title}</div>
          {pagination ? (
            <div className="sd-pages-wrap">
              <SharedPages pagination={pagination} />
            </div>
          ) : (
            <article className="sd-sheet" dangerouslySetInnerHTML={{ __html: html }} />
          )}
          <p className="sd-foot">
            {doc.ownerName ? `Shared by ${doc.ownerName} · ` : ''}
            Last updated {formatDate(doc.modifiedAt)} ·{' '}
            <a href="/signup">Create your own documents with WordOra</a>
          </p>
        </main>
      )}
    </div>
  );
}

export default SharedDocument;
