import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppTitleBar from './AppTitleBar';
import BackstageSidebar from './BackstageSidebar';
import HomeSection from './sections/HomeSection';
import NewSection from './sections/NewSection';
import OpenSection from './sections/OpenSection';
import InfoSection from './sections/InfoSection';
import AccountSection from './sections/AccountSection';
import { getSession, clearSession } from '../../../services/authService';
import './FileBackstage.css';

const nextStep = {
  share: 'Share',
  save: 'Save',
  saveas: 'Save As',
  history: 'History',
  print: 'Print',
  export: 'Export',
  close: 'Close',
};

function FileBackstage({ doc, getContent, isDirty = false, onBack }) {
  const navigate = useNavigate();
  const [section, setSection] = useState('home');
  const [user, setUser] = useState(getSession);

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

  // Options opens the separate Settings page
  const choose = (id) => {
    if (id === 'options') {
      leaveTo(() => '/settings');
      return;
    }
    setSection(id);
  };

  let content;
  if (section === 'home') {
    content = <HomeSection leaveTo={leaveTo} onMoreTemplates={() => setSection('new')} />;
  } else if (section === 'new') {
    content = <NewSection leaveTo={leaveTo} />;
  } else if (section === 'open') {
    content = <OpenSection leaveTo={leaveTo} />;
  } else if (section === 'info') {
    content = <InfoSection doc={doc} getContent={getContent} />;
  } else if (section === 'account') {
    content = (
      <AccountSection user={user} onUpdated={setUser} onLogout={logout} leaveTo={leaveTo} />
    );
  } else {
    content = (
      <div className="fb-panel">
        <h1 className="fb-title">{nextStep[section]}</h1>
        <p className="fb-muted">This section is built in the next step.</p>
      </div>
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
      />

      <div className="fb-body">
        <BackstageSidebar active={section} onChange={choose} onBack={onBack} />
        <main className="fb-main">{content}</main>
      </div>
    </div>
  );
}

export default FileBackstage;