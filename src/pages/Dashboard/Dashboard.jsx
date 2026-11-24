import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Square, X } from 'lucide-react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import TemplateGallery from './components/TemplateGallery';
import DocumentList from './components/DocumentList';
import AppTitleBar from '../../components/AppTitleBar';
import { templates } from './data/templates';
import { spreadsheetTemplates } from './data/spreadsheetTemplates';
import { useDocuments } from './hooks/useDocuments';
import { exportAsWord, exportAsText } from '../../utils/exportDocument';
// import { getSession, clearSession } from '../../services/authService';
import { getSession, logoutUser } from '../../services/authService';
import { getSettings } from '../../services/settingsService';
import { documentStore } from '../../services/documentStore';
import StatusBanner from '../../components/StatusBanner';
import ImportBrowserDocs from './components/ImportBrowserDocs';
import SignInRequiredDialog from '../Editor/components/SignInRequiredDialog';
import './Dashboard.css';

function Dashboard() {
  const navigate = useNavigate();
  const [view, setView] = useState('home');
  const [query, setQuery] = useState('');
  const [session, setSession] = useState(getSession);
  const [isMinimized, setIsMinimized] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [lockedFeature, setLockedFeature] = useState(null);
  const [notice, setNotice] = useState('');

  const {
    docs,
    loading,
    error,
    loadError,
    clearError,
    reload,
    createDocument,
    renameDocument,
    toggleStar,
    moveToTrash,
    restore,
    deleteForever,
    emptyTrash,
  } = useDocuments();

  const live = docs.filter((d) => !d.trashed);
  const q = query.trim().toLowerCase();
  const search = (list) => list.filter((d) => d.title.toLowerCase().includes(q));
  const blank = templates.find((t) => t.id === 'blank');

  const openDoc = (id) => navigate(`/editor/${id}`);
  const createFrom = async (template) => {
    const doc = await createDocument(template);
    if (doc) openDoc(doc.id);
  };

  const logout = () => {
    logoutUser();
    setSession(null);
    navigate('/login');
  };
   
  // Minimize: hide the dashboard and leave a small bar at the bottom-left
  const minimizeApp = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    setNavOpen(false);
    setIsMinimized(true);
  };

  // Close: leave the app and go back to the login page (does not sign out)
  const closeApp = () => {
    if (window.confirm('Close WordOra and go back to the login page?')) {
      navigate('/login');
    }
  };

  const chooseView = (id) => {
    setView(id);
    setNavOpen(false);
  };

  // Guests cannot export. Signed-in users download the whole document.
  const download = async (doc, exporter) => {
    if (!session) {
      setLockedFeature('Downloading a document');
      return;
    }

    try {
      const full = await documentStore.get(doc.id);
      if (!full) throw new Error('not found');
      exporter(full);
    } catch {
      setNotice('Could not download this document. Please try again.');
    }
  };

  const actions = {
    open: openDoc,
    rename: renameDocument,
    star: toggleStar,
    trash: moveToTrash,
    restore,
    deleteForever: (id) =>
      window.confirm('Delete this document permanently?') && deleteForever(id),
    emptyTrash: () =>
      window.confirm('Permanently delete everything in Trash?') && emptyTrash(),
    exportWord: (doc) => download(doc, exportAsWord),
    exportText: (doc) => download(doc, exportAsText),
  };

  const counts = {
    starred: live.filter((d) => d.starred).length,
    trash: docs.length - live.length,
  };

  const { defaultSort } = getSettings();

  let content;
  if (view === 'home') {
    content = (
      <>
        <TemplateGallery
          templates={templates}
          spreadsheetTemplates={spreadsheetTemplates}
          onSelect={createFrom}
        />
        <DocumentList
          key="home"
          title="Recent documents"
          docs={search(live)}
          defaultSort="opened"
          limit={8}
          emptyText="No documents yet. Pick a template above to create one."
          actions={actions}
        />
      </>
    );
  } else if (view === 'documents') {
    content = (
      <DocumentList
        key="documents"
        title="My Documents"
        docs={search(live)}
        defaultSort={defaultSort}
        emptyText="You have no documents yet."
        actions={actions}
      />
    );
  } else if (view === 'recent') {
    content = (
      <DocumentList
        key="recent"
        title="Recent Documents"
        docs={search(live)}
        defaultSort="opened"
        emptyText="Nothing opened recently."
        actions={actions}
      />
    );
  } else if (view === 'starred') {
    content = (
      <DocumentList
        key="starred"
        title="Starred Documents"
        docs={search(live.filter((d) => d.starred))}
        defaultSort={defaultSort}
        emptyText="Star a document to see it here."
        actions={actions}
      />
    );
  } else {
    content = (
      <DocumentList
        key="trash"
        title="Trash"
        mode="trash"
        docs={search(docs.filter((d) => d.trashed))}
        emptyText="Trash is empty."
        actions={actions}
      />
    );
  }

  if (loading) {
    content = <p className="dash-empty">Loading your documents…</p>;
  } else if (loadError && docs.length === 0) {
    // The list could not be loaded: that is not the same as having no documents
    content = (
      <div className="dash-empty" role="alert">
        <p>{loadError}</p>
        <button type="button" className="dash-retry" onClick={reload}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <>
      <div className={`dash-app ${isMinimized ? 'is-hidden' : ''}`}>
        <AppTitleBar
          user={session}
          onSettings={() => navigate('/settings')}
          onLogin={() => navigate('/login')}
          onSignup={() => navigate('/signup')}
          onLogout={logout}
          onMinimize={minimizeApp}
          onClose={closeApp}
          closeTitle="Close WordOra"
          onMenu={() => setNavOpen((open) => !open)}
        />

        <div className="dash-layout">
          <Sidebar
            active={view}
            onChange={chooseView}
            session={session}
            onLogin={() => navigate('/login')}
            counts={counts}
            open={navOpen}
          />

          {navOpen && <div className="dash-backdrop" onClick={() => setNavOpen(false)} />}

          <main className="dash-main">
            <Header
              session={session}
              query={query}
              onQuery={setQuery}
              onNew={() => createFrom(blank)}
            />
            <div className="dash-content">
              <StatusBanner
                message={notice || error}
                onClose={() => {
                  setNotice('');
                  clearError();
                }}
              />
              {content}
            </div>
          </main>
        </div>
      </div>

      {isMinimized && (
        <div className="dash-min-screen">
          <p>WordOra is minimized. Use the bar at the bottom to open it again.</p>

          <div className="dash-min-bar">
            <button
              className="dash-min-open"
              title="Restore"
              onClick={() => setIsMinimized(false)}
            >
              <span className="dash-min-logo">W</span>
              WordOra
            </button>
            <button
              className="dash-min-btn"
              title="Restore"
              onClick={() => setIsMinimized(false)}
            >
              <Square size={13} />
            </button>
            <button className="dash-min-btn dash-min-close" title="Close WordOra" onClick={closeApp}>
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      <SignInRequiredDialog
        feature={lockedFeature}
        onLogin={() => navigate('/login')}
        onSignup={() => navigate('/signup')}
        onClose={() => setLockedFeature(null)}
      />

      {session && <ImportBrowserDocs user={session} onImported={reload} />}
    </>
  );
}

export default Dashboard;