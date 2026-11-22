import { useState } from 'react';
import {
  FileText, Cloud, Monitor, Globe, Plus, FolderOpen, Download,
} from 'lucide-react';
import { documentStore } from '../../../../services/documentStore';
import { htmlToText } from '../../../../utils/helpers';
import { validateFileName, cleanFileName } from '../../../../utils/fileName';
import { FORMATS, downloadFile } from '../../../../utils/fileExport';
import BrowseDialog from '../BrowseDialog';

const GROUPS = [
  {
    label: null,
    items: [{ id: 'wordora', title: 'WordOra', sub: 'My Documents', icon: FileText }],
  },
  {
    label: 'Personal',
    items: [
      { id: 'onedrive', title: 'OneDrive', sub: 'Not connected', icon: Cloud, iconClass: 'cloud' },
    ],
  },
  {
    label: 'Other locations',
    items: [
      { id: 'pc', title: 'This PC', icon: Monitor },
      { id: 'addplace', title: 'Add a Place', icon: Globe, plus: true },
      { id: 'browse', title: 'Browse', icon: FolderOpen },
    ],
  },
];

const PROVIDERS = [
  { id: 'onedrive', name: 'OneDrive', text: 'Microsoft cloud storage' },
  { id: 'gdrive', name: 'Google Drive', text: 'Google cloud storage' },
  { id: 'dropbox', name: 'Dropbox', text: 'Dropbox cloud storage' },
];

const FORMAT_HINTS = {
  docx: 'An editable document',
  pdf: 'A fixed layout, ready to share',
};

function SaveAsSection({ doc, getContent, leaveTo }) {
  const [place, setPlace] = useState('wordora');
  const [copyName, setCopyName] = useState(() => (doc ? `${doc.title} - Copy` : ''));
  const [pcName, setPcName] = useState(() => (doc ? doc.title : ''));
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState('');
  const [browsing, setBrowsing] = useState(false);

  if (!doc) {
    return (
      <div className="fb-panel">
        <h1 className="fb-title">Save As</h1>
        <p className="fb-muted">No document is open.</p>
      </div>
    );
  }

  const choosePlace = (id) => {
    if (id === 'browse') {
      setBrowsing(true);
      return;
    }
    setPlace(id);
    setNotice(null);
  };

  // Reads the latest editor content. Never exports a silently empty document.
  const prepare = () => {
    let content;
    try {
      content = getContent ? getContent() : doc.content;
    } catch {
      content = null;
    }
    if (typeof content !== 'string') {
      return { error: 'Could not read the editor content, so nothing was saved or exported.' };
    }
    if (htmlToText(content) === '' && !window.confirm('This document is empty. Continue anyway?')) {
      return { cancelled: true };
    }
    return { content };
  };

  // 1) A new WordOra document (a copy with its own ID)
  const saveCopy = async () => {
    setNotice(null);
    const title = copyName.trim();

    if (!title) {
      setNotice({ type: 'error', text: 'Please enter a document name.' });
      return;
    }
    if (title.length > 100) {
      setNotice({ type: 'error', text: 'The name can be at most 100 characters.' });
      return;
    }

    const prepared = prepare();
    if (prepared.cancelled) return;
    if (prepared.error) {
      setNotice({ type: 'error', text: prepared.error });
      return;
    }

    // if the list cannot be loaded, the "same name" question is skipped
    const allDocs = await documentStore.list().catch(() => []);
    const exists = allDocs.some(
      (d) => !d.trashed && d.title.trim().toLowerCase() === title.toLowerCase()
    );
    if (
      exists &&
      !window.confirm(
        `A document named "${title}" already exists in My Documents. Save another copy with the same name?`
      )
    ) {
      return;
    }

    const copy = await documentStore
      .duplicate(doc.id, { title, content: prepared.content })
      .catch(() => null);
    if (!copy) {
      setNotice({
        type: 'error',
        text: 'Could not save the copy. Your original document was not changed.',
      });
      return;
    }

    setNotice({
      type: 'success',
      text: `Saved "${title}" as a new document in My Documents. The original was not changed.`,
      openId: copy.id,
    });
  };

  // 2) A file download (does not add anything to My Documents)
  const download = async (format, rawName) => {
    const problem = validateFileName(rawName);
    if (problem) return { ok: false, error: problem };

    const prepared = prepare();
    if (prepared.cancelled) return { ok: false };
    if (prepared.error) return { ok: false, error: prepared.error };

    const name = cleanFileName(rawName);
    try {
      await downloadFile(prepared.content, format, name);
      setNotice({
        type: 'success',
        text: `Created "${name}${FORMATS[format].ext}". Your browser saved it to its download location. No new document was added to WordOra.`,
      });
      return { ok: true };
    } catch (error) {
      console.error('Export failed', error);
      const text =
        error && error.message === 'EXPORT_LIBRARIES_MISSING'
          ? "DOCX and PDF export isn't set up yet: the export libraries haven't been installed."
          : 'Could not create the file. Please try again.';
      return { ok: false, error: text };
    }
  };

  const downloadFromPc = async (format) => {
    setNotice(null);
    setBusy(format);
    const result = await download(format, pcName);
    setBusy('');
    if (!result.ok && result.error) setNotice({ type: 'error', text: result.error });
  };

  return (
    <div className="fb-panel">
      <h1 className="fb-title">Save As</h1>

      <div className="fb-saveas">
        <div className="fb-places">
          {GROUPS.map((group, index) => (
            <div key={index} className="fb-place-group">
              {group.label && <div className="fb-place-label">{group.label}</div>}
              {group.items.map((item) => (
                <button
                  key={item.id}
                  className={`fb-place ${place === item.id && item.id !== 'browse' ? 'active' : ''}`}
                  onClick={() => choosePlace(item.id)}
                >
                  <span className={`fb-place-icon ${item.iconClass || ''}`}>
                    <item.icon size={26} />
                    {item.plus && <Plus size={12} className="fb-globe-plus" />}
                  </span>
                  <span className="fb-place-text">
                    <strong>{item.title}</strong>
                    {item.sub && <span>{item.sub}</span>}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="fb-pane">
          {notice && (
            <div
              className={`fb-banner ${notice.type}`}
              role={notice.type === 'error' ? 'alert' : 'status'}
            >
              <span>{notice.text}</span>
              {notice.openId && (
                <button
                  className="fb-primary"
                  onClick={() => leaveTo(() => `/editor/${notice.openId}`)}
                >
                  Open the copy
                </button>
              )}
            </div>
          )}

          {place === 'wordora' && (
            <div className="fb-card">
              <h3>Save a copy in WordOra</h3>
              <p className="fb-muted">
                Creates a new document using your latest text.
                The original keeps its last saved version.
              </p>
              <div className="fb-field">
                <label htmlFor="copy-name">Document name</label>
                <input
                  id="copy-name"
                  value={copyName}
                  onChange={(e) => setCopyName(e.target.value)}
                />
              </div>
              <button className="fb-primary" onClick={saveCopy}>Save a copy</button>
            </div>
          )}

          {place === 'onedrive' && (
            <div className="fb-card">
              <h3>OneDrive</h3>
              <p className="fb-muted">
                Cloud storage isn't available yet. WordOra isn't connected to OneDrive, so
                nothing can be saved there. Connecting it needs a Microsoft app registration and
                a sign-in flow, which are not set up.
              </p>
            </div>
          )}

          {place === 'pc' && (
            <div className="fb-card">
              <h3>Download to this computer</h3>
              <p className="fb-muted">
               
              </p>

              <div className="fb-field">
                <label htmlFor="pc-name">File name</label>
                <input
                  id="pc-name"
                  value={pcName}
                  onChange={(e) => setPcName(e.target.value)}
                />
              </div>

              <h3>Choose a format</h3>
              <div className="fb-file-rows">
                {['docx', 'pdf'].map((format) => (
                  <button
                    key={format}
                    className="fb-file-row"
                    disabled={busy !== ''}
                    onClick={() => downloadFromPc(format)}
                  >
                    <span className="fb-file-icon">
                      <FileText size={26} />
                    </span>
                    <span className="fb-place-text">
                      <strong>{FORMATS[format].label}</strong>
                      <span>{FORMAT_HINTS[format]}</span>
                    </span>
                    <span className="fb-file-action">
                      {busy === format ? (
                        <>
                          <span className="fb-spinner dark" /> Creating…
                        </>
                      ) : (
                        <>
                          <Download size={16} /> Download
                        </>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {place === 'addplace' && (
            <div className="fb-card">
              <h3>Add a Place</h3>
              <p className="fb-muted">
                Storage services you could connect. None of these is connected, and none can be
                connected yet.
              </p>
              <div className="fb-providers">
                {PROVIDERS.map((p) => (
                  <div key={p.id} className="fb-provider">
                    <div>
                      <strong>{p.name}</strong>
                      <span>{p.text}</span>
                    </div>
                    <span className="fb-badge">Not available yet</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {browsing && (
        <BrowseDialog
          defaultName={doc.title}
          onSave={download}
          onClose={() => setBrowsing(false)}
        />
      )}
    </div>
  );
}

export default SaveAsSection;