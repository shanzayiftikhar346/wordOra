import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppTitleBar from '../../../components/AppTitleBar';
import BackstageSidebar from './BackstageSidebar';
import HomeSection from './sections/HomeSection';
import NewSection from './sections/NewSection';
import OpenSection from './sections/OpenSection';
import InfoSection from './sections/InfoSection';
import AccountSection from './sections/AccountSection';
import SaveSection from './sections/SaveSection';
import SaveAsSection from './sections/SaveAsSection';
import ShareSection from './sections/ShareSection';
import HistorySection from './sections/HistorySection';
import PrintSection from './sections/PrintSection';
import ExportSection from './sections/ExportSection';
import { getSession, clearSession } from '../../../services/authService';
import './FileBackstage.css';

function FileBackstage({
  doc,
  getContent,
  isDirty = false,
  onSave,
  onRename,
  onBack,
  onMinimize,
  onClose,
}) {
  const navigate = useNavigate();
  const [section, setSection] = useState('home');
  const [user, setUser] = useState(getSession);
  const [saveResult, setSaveResult] = useState(null);

  // Asks before leaving if there are unsaved changes, then goes to the path
  const leaveTo = (getPath) => {
    if (isDirty && !window.confirm('You have unsaved changes. Leave without saving?')) {
      return;
    }
    navigate(getPath());
  };

  const logout = () =>
    leaveTo(() => {
      clearSession();
      setUser(null);
      return '/login';
    });

  // Uses the editor's own save function
  const runSave = () => {
    if (!onSave) {
      setSaveResult({ status: 'unavailable' });
      return;
    }
    let ok = false;
    try {
      ok = onSave() === true;
    } catch {
      ok = false;
    }
    setSaveResult(ok ? { status: 'success', at: new Date() } : { status: 'error' });
  };

  const choose = (id) => {
    if (id === 'options') {
      leaveTo(() => '/settings');
      return;
    }
    if (id === 'close') {
      // The editor's own close flow handles the "save changes?" question
      if (onClose) onClose();
      else leaveTo(() => '/dashboard');
      return;
    }
    if (id === 'save') runSave();
    setSection(id);
  };

  let content;
  if (section === 'home') {
    content = <HomeSection leaveTo={leaveTo} onMoreTemplates={() => setSection('new')} />;
  } else if (section === 'new') {
    content = <NewSection leaveTo={leaveTo} />;
  } else if (section === 'open') {
    content = <OpenSection leaveTo={leaveTo} />;
  } else if (section === 'share') {
    content = <ShareSection doc={doc} getContent={getContent} />;
  } else if (section === 'info') {
    content = <InfoSection doc={doc} getContent={getContent} />;
  } else if (section === 'save') {
    content = (
      <SaveSection result={saveResult} doc={doc} onBack={onBack} onRetry={runSave} />
    );
  } else if (section === 'saveas') {
    content = <SaveAsSection doc={doc} getContent={getContent} onRename={onRename} />;
  } else if (section === 'history') {
    content = <HistorySection doc={doc} />;
  } else if (section === 'print') {
    content = <PrintSection doc={doc} getContent={getContent} />;
  } else if (section === 'export') {
    content = <ExportSection doc={doc} getContent={getContent} />;
  } else if (section === 'account') {
    content = (
      <AccountSection user={user} onUpdated={setUser} onLogout={logout} leaveTo={leaveTo} />
    );
  }

  return (
    <div className="fb-root">
      <AppTitleBar
        user={user}
        docTitle={doc ? doc.title : ''}
        onAccount={() => setSection('account')}
        onLogin={() => leaveTo(() => '/login')}
        onSignup={() => leaveTo(() => '/signup')}
        onLogout={logout}
        onMinimize={onMinimize}
        onClose={onClose}
      />

      <div className="fb-body">
        <BackstageSidebar active={section} onChange={choose} onBack={onBack} />
        <main className="fb-main">{content}</main>
      </div>
    </div>
  );
}

export default FileBackstage;