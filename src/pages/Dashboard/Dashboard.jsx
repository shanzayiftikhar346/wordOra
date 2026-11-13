import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import TemplateGallery from './components/TemplateGallery';
import DocumentList from './components/DocumentList';
import SettingsView from './components/SettingsView';
import { templates } from './data/templates';
import { useDocuments } from './hooks/useDocuments';
import { exportAsWord, exportAsText } from '../../utils/exportDocument';
import './Dashboard.css';

function loadUser() {
  try {
    return JSON.parse(localStorage.getItem('wordora_user')) || { name: 'Shanzay' };
  } catch {
    return { name: 'Shanzay' };
  }
}

function Dashboard() {
  const navigate = useNavigate();
  const [view, setView] = useState('home');
  const [query, setQuery] = useState('');
  const [user, setUser] = useState(loadUser);

  const {
    docs,
    createDocument,
    renameDocument,
    toggleStar,
    moveToTrash,
    restore,
    deleteForever,
    emptyTrash,
    resetDocuments,
    clearDocuments,
  } = useDocuments();

  const live = docs.filter((d) => !d.trashed);
  const q = query.trim().toLowerCase();
  const search = (list) => list.filter((d) => d.title.toLowerCase().includes(q));
  const blank = templates.find((t) => t.id === 'blank');

  const openDoc = (id) => navigate(`/editor/${id}`);
  const createFrom = (template) => openDoc(createDocument(template).id);

  const saveName = (name) => {
    const next = { name: name.trim() || 'User' };
    setUser(next);
    localStorage.setItem('wordora_user', JSON.stringify(next));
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
    exportWord: exportAsWord,
    exportText: exportAsText,
  };

  const counts = {
    starred: live.filter((d) => d.starred).length,
    trash: docs.length - live.length,
  };

  let content;
  if (view === 'home') {
    content = (
      <>
        <TemplateGallery templates={templates} onSelect={createFrom} />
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
        emptyText="Star a document to see it here."
        actions={actions}
      />
    );
  } else if (view === 'trash') {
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
  } else {
    content = (
      <SettingsView
        user={user}
        onSaveName={saveName}
        onReset={resetDocuments}
        onClear={clearDocuments}
      />
    );
  }

  return (
    <div className="dash-layout">
      <Sidebar active={view} onChange={setView} user={user} counts={counts} />

      <main className="dash-main">
        <Header
          user={user}
          query={query}
          onQuery={setQuery}
          onNew={() => createFrom(blank)}
        />
        <div className="dash-content">{content}</div>
      </main>
    </div>
  );
}

export default Dashboard;