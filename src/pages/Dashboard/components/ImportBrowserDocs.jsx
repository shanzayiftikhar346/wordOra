import { useState } from 'react';
import Modal from './Modal';
import { documentStore, listLocalDocuments, SEED_TITLES } from '../../../services/documentStore';
import { formatDate } from '../../../utils/helpers';
import './ImportBrowserDocs.css';

// The values the server accepts for a document's print setup
const PAPERS = ['A3', 'A4', 'A5', 'Letter', 'Legal'];
const ORIENTATIONS = ['portrait', 'landscape'];
const MARGINS = ['narrow', 'normal', 'wide'];
const SCALES = [50, 75, 90, 100, 125, 150];

const doneKey = (user) => `wordora_import_done_${user.id}`;

function alreadyHandled(user) {
  try {
    return localStorage.getItem(doneKey(user)) === '1';
  } catch {
    return true;
  }
}

function markHandled(user) {
  try {
    localStorage.setItem(doneKey(user), '1');
  } catch {
    // not important
  }
}

const isSample = (doc) => SEED_TITLES.includes(doc.title);

function cleanPage(page) {
  if (!page || typeof page !== 'object') return undefined;

  const clean = {};
  if (PAPERS.includes(page.paper)) clean.paper = page.paper;
  if (ORIENTATIONS.includes(page.orientation)) clean.orientation = page.orientation;
  if (MARGINS.includes(page.margin)) clean.margin = page.margin;
  if (SCALES.includes(page.scale)) clean.scale = page.scale;

  return Object.keys(clean).length > 0 ? clean : undefined;
}

// Shown once per account and browser: offers to copy the documents that were
// created in this browser (as a guest) into the account on the server.
function ImportBrowserDocs({ user, onImported }) {
  const [candidates] = useState(() =>
    alreadyHandled(user) ? [] : listLocalDocuments().filter((d) => !d.trashed)
  );
  const [open, setOpen] = useState(() => candidates.length > 0);
  const [selected, setSelected] = useState(
    () => new Set(candidates.filter((d) => !isSample(d)).map((d) => d.id))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [importedCount, setImportedCount] = useState(null);

  if (!open) return null;

  const toggle = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const later = () => setOpen(false); // asks again next time

  const neverAsk = () => {
    markHandled(user);
    setOpen(false);
  };

  const importSelected = async () => {
    setBusy(true);
    setError('');

    try {
      const chosen = candidates.filter((d) => selected.has(d.id));

      await documentStore.importMany(
        chosen.map((d) => ({
          title: d.title,
          type: d.type,
          content: d.content,
          starred: d.starred === true,
          createdAt: d.createdAt,
          modifiedAt: d.modifiedAt,
          openedAt: d.openedAt,
          page: cleanPage(d.page),
        }))
      );

      markHandled(user);
      setImportedCount(chosen.length);
      if (onImported) onImported();
    } catch (err) {
      setError(err.message || 'Could not import your documents. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Import your browser documents" onClose={later} wide>
      {importedCount !== null ? (
        <>
          <p className="imp-text">
            {importedCount === 1 ? '1 document was' : `${importedCount} documents were`} added to
            your account. The copies in this browser were not deleted.
          </p>
          <div className="dash-modal-actions">
            <button type="button" className="dash-primary" onClick={later}>
              Done
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="imp-text">
            You made documents in this browser before signing in. Choose the ones to add to your
            account. Documents in your account are saved on the server, so you can open them on
            any device.
          </p>

          <ul className="imp-list">
            {candidates.map((doc) => (
              <li key={doc.id}>
                <label className="imp-row">
                  <input
                    type="checkbox"
                    checked={selected.has(doc.id)}
                    onChange={() => toggle(doc.id)}
                    disabled={busy}
                  />
                  <span className="imp-title">{doc.title}</span>
                  {isSample(doc) && <span className="imp-tag">Sample</span>}
                  <span className="imp-date">{formatDate(doc.modifiedAt)}</span>
                </label>
              </li>
            ))}
          </ul>

          {error && (
            <p className="imp-error" role="alert">
              {error}
            </p>
          )}

          <div className="dash-modal-actions">
            <button type="button" className="dash-secondary" onClick={neverAsk} disabled={busy}>
              Don't import
            </button>
            <button type="button" className="dash-secondary" onClick={later} disabled={busy}>
              Ask me later
            </button>
            <button
              type="button"
              className="dash-primary"
              onClick={importSelected}
              disabled={busy || selected.size === 0}
            >
              {busy ? 'Importing…' : `Import ${selected.size}`}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

export default ImportBrowserDocs;
