import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import AppTitleBar from '../../../components/AppTitleBar';
import BackstageSidebar from './BackstageSidebar';
import ConfirmDialog from './ConfirmDialog';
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
// import { getSession, clearSession } from '../../../services/authService';
import { getSession, logoutUser } from '../../../services/authService';
import './FileBackstage.css';

function FileBackstage({
  initialSection,
  doc,
  getContent,
  isDirty = false,
  onSave,
  onRename,
  onRestored,
  onDocUpdate,
  onBack,
  onMinimize,
  onClose,
}) {
  const navigate = useNavigate();
  const [section, setSection] = useState(initialSection || 'home');
  const [user, setUser] = useState(getSession);
  const [saveResult, setSaveResult] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  const resolver = useRef(null);

  // Shows a centered confirmation dialog and resolves to true (confirm) or false
  const askConfirm = (options) =>
    new Promise((resolve) => {
      if (resolver.current) resolver.current(false);
      resolver.current = resolve;
      setDialog(options);
    });

  const answer = (value) => {
    const resolve = resolver.current;
    resolver.current = null;
    setDialog(null);
    if (resolve) resolve(value);
  };

  // Asks before leaving if there are unsaved changes, then goes to the path
  const leaveTo = async (getPath) => {
    if (isDirty) {
      const leave = await askConfirm({
        title: 'Unsaved changes',
        message:
          'You have unsaved changes in this document. If you leave now, they will be lost.',
        confirmLabel: 'Leave without saving',
        cancelLabel: 'Stay',
        danger: true,
      });
      if (!leave) return;
    }
    navigate(getPath());
  };

  const logout = () =>
    leaveTo(() => {
      logoutUser();
      setUser(null);
      return '/login';
    });

  // Uses the editor's own save function
  const runSave = async () => {
    if (!onSave) {
      setSaveResult({ status: 'unavailable' });
      return;
    }
    let ok = false;
    try {
      ok = (await onSave({ silent: true })) === true;
    } catch {
      ok = false;
    }
    setSaveResult(ok ? { status: 'success', at: new Date() } : { status: 'error' });
  };

  const choose = (id) => {
    setNavOpen(false);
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
    content = (
      <ShareSection doc={doc} getContent={getContent} onDocUpdate={onDocUpdate} />
    );
  } else if (section === 'info') {
    content = <InfoSection doc={doc} getContent={getContent} />;
  } else if (section === 'save') {
    content = (
      <SaveSection result={saveResult} doc={doc} onBack={onBack} onRetry={runSave} />
    );
  } else if (section === 'saveas') {
    content = (
      <SaveAsSection
        doc={doc}
        getContent={getContent}
        leaveTo={leaveTo}
        askConfirm={askConfirm}
      />
    );
  } else if (section === 'history') {
    content = (
      <HistorySection doc={doc} askConfirm={askConfirm} onRestored={onRestored} />
    );
  } else if (section === 'print') {
    content = (
      <PrintSection doc={doc} getContent={getContent} onDocUpdate={onDocUpdate} />
    );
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
        onRenameDoc={onRename}
        onAccount={() => setSection('account')}
        onLogin={() => leaveTo(() => '/login')}
        onSignup={() => leaveTo(() => '/signup')}
        onLogout={logout}
        onMinimize={onMinimize}
        onClose={onClose}
        onMenu={() => setNavOpen((open) => !open)}
      />

      <div className="fb-body">
        <BackstageSidebar
          active={section}
          onChange={choose}
          onBack={onBack}
          open={navOpen}
        />

        {navOpen && <div className="fb-backdrop" onClick={() => setNavOpen(false)} />}

        <main className="fb-main">{content}</main>
      </div>

      {dialog && <ConfirmDialog {...dialog} onAnswer={answer} />}
    </div>
  );
}

export default FileBackstage;