import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BackstageSidebar from './BackstageSidebar';
import HomeSection from './sections/HomeSection';
import NewSection from './sections/NewSection';
import OpenSection from './sections/OpenSection';
import InfoSection from './sections/InfoSection';
import './FileBackstage.css';

const nextStep = {
  share: 'Share',
  save: 'Save',
  saveas: 'Save As',
  history: 'History',
  print: 'Print',
  export: 'Export',
  close: 'Close',
  account: 'Account',
  options: 'Options',
};

function FileBackstage({ doc, getContent, isDirty = false, onBack }) {
  const navigate = useNavigate();
  const [section, setSection] = useState('home');

  // Asks before leaving if there are unsaved changes, then goes to the path
  const leaveTo = (getPath) => {
    if (isDirty && !window.confirm('You have unsaved changes. Leave without saving?')) {
      return;
    }
    navigate(getPath());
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
      <BackstageSidebar active={section} onChange={setSection} onBack={onBack} />
      <main className="fb-main">{content}</main>
    </div>
  );
}

export default FileBackstage;