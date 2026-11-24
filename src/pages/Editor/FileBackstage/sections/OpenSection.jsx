import { useState, useRef } from 'react';
import { Search, Upload } from 'lucide-react';
import { documentStore } from '../../../../services/documentStore';
import { sanitizeHtml } from '../../../../utils/sanitizeHtml';
import { DocRow } from '../parts';
import { useDocumentList } from '../useDocumentList';

const SUPPORTED = ['txt', 'html', 'htm'];
const MAX_SIZE = 2 * 1024 * 1024;

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const textToHtml = (text) =>
  text
    .split(/\r?\n/)
    .map((line) => `<p>${line.trim() ? escapeHtml(line) : '<br>'}</p>`)
    .join('');

function OpenSection({ leaveTo }) {
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const fileInput = useRef(null);

  const { docs: allDocs, status, error: loadError, reload, source } = useDocumentList();

  const needle = query.trim().toLowerCase();
  const docs = allDocs
    .filter((d) => !d.trashed && d.title.toLowerCase().includes(needle))
    .sort((a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt));

  const open = (id) => leaveTo(() => `/editor/${id}`);

  const handleFile = async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setError('');

    const ext = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : '';
    if (!SUPPORTED.includes(ext)) {
      setError("This file type isn't supported yet. Please choose a .txt or .html file.");
      return;
    }
    if (file.size === 0) {
      setError('This file is empty.');
      return;
    }
    if (file.size > MAX_SIZE) {
      setError('This file is larger than 2 MB.');
      return;
    }

    try {
      const text = await file.text();
      const content = ext === 'txt' ? textToHtml(text) : sanitizeHtml(text);
      if (!content.trim()) {
        setError('This file has no readable content.');
        return;
      }
      const title = file.name.replace(/\.[^.]+$/, '');
      const created = await documentStore.createFromImport({ title, content });
      leaveTo(() => `/editor/${created.id}`);
    } catch (err) {
      setError(
        err && err.status
          ? err.message
          : 'Could not read this file. Please try another one.'
      );
    }
  };

  return (
    <div className="fb-panel">
      <h1 className="fb-title">Open</h1>

      <div className="fb-toolbar">
        <div className="fb-search">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search documents"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <button className="fb-button" onClick={() => fileInput.current.click()}>
          <Upload size={16} /> Import from computer
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".txt,.html,.htm"
          onChange={handleFile}
          hidden
        />
      </div>

      <p className="fb-muted">
        {source === 'local'
          ? 'These documents are stored in this browser only. Sign in to keep them in your account.'
          : 'These are the documents in your WordOra account.'}{' '}
        Importing a file (.txt or .html, up to 2 MB) makes a new WordOra document; your original file is not changed.
      </p>
      {error && (
        <p className="fb-error" role="alert">
          {error}
        </p>
      )}

      {status === 'error' && (
        <div className="fb-banner error" role="alert">
          <span>{loadError}</span>
          <button className="fb-button" onClick={reload}>
            Retry
          </button>
        </div>
      )}

      <div className="fb-list" aria-busy={status === 'loading'}>
        {docs.map((doc) => (
          <DocRow key={doc.id} doc={doc} onOpen={open} />
        ))}
        {docs.length === 0 && status === 'loading' && (
          <p className="fb-empty" role="status">Loading your documents…</p>
        )}
        {docs.length === 0 && status === 'ready' && (
          <p className="fb-empty">
            {query ? 'No documents match your search.' : 'You have no documents yet.'}
          </p>
        )}
      </div>
    </div>
  );
}

export default OpenSection;