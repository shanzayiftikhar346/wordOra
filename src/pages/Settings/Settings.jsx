import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  getSettings, saveSettings, FONT_OPTIONS, SIZE_OPTIONS, SORT_OPTIONS,
} from '../../services/settingsService';
import { documentStore } from '../../services/documentStore';
import { getSession } from '../../services/authService';
import { exportAllAsJson } from '../../utils/exportDocument';
import { PAPER_SIZES } from '../../utils/printDocument';
import './Settings.css';

const sections = [
  { id: 'general', label: 'General' },
  { id: 'editor', label: 'Editor' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'privacy', label: 'Privacy and Security' },
];

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`st-switch ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
    />
  );
}

function Row({ title, hint, children }) {
  return (
    <div className="st-row">
      <div className="st-row-text">
        <strong>{title}</strong>
        {hint && <span>{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Settings() {
  const navigate = useNavigate();
  const [section, setSection] = useState('general');
  const [settings, setSettings] = useState(getSettings);
  const [notice, setNotice] = useState('');

  const flash = (text) => {
    setNotice(text);
    window.setTimeout(() => setNotice(''), 2000);
  };

  const update = async (changes) => {
    const next = await saveSettings(changes);
    if (!next) {
      flash('Could not save this setting.');
      return;
    }
    setSettings(next);
    flash('Saved');
  };

  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/dashboard'));

  const signedIn = Boolean(getSession());
  const [docCount, setDocCount] = useState(null);

  useEffect(() => {
    let cancelled = false;

    documentStore
      .list()
      .then((list) => {
        if (!cancelled) setDocCount(list.length);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const downloadAll = async () => {
    try {
      const docs = await documentStore.exportAll();
      if (docs.length === 0) {
        flash('There are no documents to download.');
        return;
      }
      exportAllAsJson(docs);
    } catch (error) {
      flash(error.message || 'Could not download your documents.');
    }
  };

  const deleteAll = async () => {
    const where = signedIn ? 'in your WordOra account' : 'stored on this device';
    if (!window.confirm(`Delete ALL documents ${where}? This cannot be undone.`)) return;

    try {
      await documentStore.deleteAll();
      setDocCount(0);
      flash(`All documents ${where} were deleted.`);
    } catch (error) {
      flash(error.message || 'Could not delete your documents.');
    }
  };

  const font = FONT_OPTIONS.find((f) => f.id === settings.editorFont);

  return (
    <div className="st-root">
      <header className="st-header">
        <button className="st-back" onClick={goBack}>
          <ArrowLeft size={16} /> Back
        </button>
        <div className="st-brand">
          <div className="st-logo">W</div>
          WordOra
        </div>
        <span className="st-header-title">Settings</span>
      </header>

      <div className="st-body">
        <nav className="st-menu">
          {sections.map((s) => (
            <button
              key={s.id}
              className={section === s.id ? 'active' : ''}
              onClick={() => setSection(s.id)}
            >
              {s.label}
            </button>
          ))}
        </nav>

        <main className="st-content">
          {section === 'general' && (
            <>
              <h2>General</h2>
              <p className="st-sub">Changes are saved automatically.</p>

              <Row
                title="AutoSave by default"
                hint="Used when you open a document in the editor."
              >
                <Toggle
                  label="AutoSave by default"
                  checked={settings.autoSave}
                  onChange={(value) => update({ autoSave: value })}
                />
              </Row>

              <Row
                title="Default sorting"
                hint="For My Documents and Starred Documents on the dashboard."
              >
                <select
                  className="st-select"
                  value={settings.defaultSort}
                  onChange={(e) => update({ defaultSort: e.target.value })}
                >
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
              </Row>

              <p className="st-sub">WordOra is available in English only for now.</p>
            </>
          )}

          {section === 'editor' && (
            <>
              <h2>Editor</h2>
              <p className="st-sub">Defaults for text that has no formatting of its own.</p>

              <Row title="Default font">
                <select
                  className="st-select"
                  value={settings.editorFont}
                  onChange={(e) => update({ editorFont: e.target.value })}
                >
                  <option value="">Editor default</option>
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>{f.label}</option>
                  ))}
                </select>
              </Row>

              <Row title="Default font size">
                <select
                  className="st-select"
                  value={settings.editorFontSize}
                  onChange={(e) => update({ editorFontSize: e.target.value })}
                >
                  <option value="">Editor default</option>
                  {SIZE_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </Row>

              <div
                className="st-preview"
                style={{
                  fontFamily: font ? font.css : undefined,
                  fontSize: settings.editorFontSize || undefined,
                }}
              >
                The quick brown fox jumps over the lazy dog.
              </div>

              <Row
                title="Default paper size"
                hint="Used when printing and creating a PDF."
              >
                <select
                  className="st-select"
                  value={settings.printPaper}
                  onChange={(e) => update({ printPaper: e.target.value })}
                >
                  {Object.entries(PAPER_SIZES).map(([key, p]) => (
                    <option key={key} value={key}>{p.label}</option>
                  ))}
                </select>
              </Row>

              <Row
                title="Default orientation"
                hint="Used when printing and creating a PDF."
              >
                <select
                  className="st-select"
                  value={settings.printOrientation}
                  onChange={(e) => update({ printOrientation: e.target.value })}
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </Row>

              <p className="st-sub">
                Paper size and orientation are applied by Chrome and Edge. Safari may ignore them.
              </p>
            </>
          )}

          {section === 'notifications' && (
            <>
              <h2>Notifications</h2>
              <p className="st-sub">Changes are saved automatically.</p>

              <Row
                title="Show tips on the dashboard"
                hint="The Tips menu (bell icon) in the dashboard header."
              >
                <Toggle
                  label="Show tips on the dashboard"
                  checked={settings.showTips}
                  onChange={(value) => update({ showTips: value })}
                />
              </Row>

              <p className="st-sub">
                Sharing and email notifications will appear here once the server can send them.
              </p>
            </>
          )}

          {section === 'privacy' && (
            <>
              <h2>Privacy and Security</h2>
              <p className="st-sub">
                {signedIn
                  ? `Your documents are stored in your WordOra account (${docCount === null ? '…' : docCount}).`
                  : `Your documents are stored in this browser (${docCount === null ? '…' : docCount} on this device).`}
              </p>

              <Row
                title="Download all my documents"
                hint="A .json file you can keep as a backup."
              >
                <button className="st-btn" onClick={downloadAll}>Download</button>
              </Row>

              <Row
                title={signedIn ? 'Delete all my documents' : 'Delete all documents on this device'}
                hint="This cannot be undone."
              >
                <button className="st-btn st-btn-danger" onClick={deleteAll}>Delete all</button>
              </Row>

              <p className="st-sub">
                Change your password or delete your account from File, Account in the editor.
              </p>
            </>
          )}
        </main>
      </div>

      {notice && <div className="st-notice">{notice}</div>}
    </div>
  );
}

export default Settings;