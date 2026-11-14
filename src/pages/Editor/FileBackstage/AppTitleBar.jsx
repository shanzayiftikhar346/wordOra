import { useState, useEffect, useRef } from 'react';
import { UserRound, Square, Copy, LogIn, UserPlus, LogOut } from 'lucide-react';
import { getInitials } from '../../../utils/helpers';

function AppTitleBar({ user, docTitle, onAccount, onLogin, onSignup, onLogout }) {
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(!!document.fullscreenElement);
  const menuRef = useRef(null);

  useEffect(() => {
    const onFullscreen = () => setFull(!!document.fullscreenElement);
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen);
      document.removeEventListener('mousedown', onDown);
    };
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  };

  const pick = (action) => () => {
    setOpen(false);
    action();
  };

  const name = user ? user.fullName || user.username || 'Account' : 'Guest';

  return (
    <header className="fb-titlebar">
      <div className="fb-brand">
        <div className="fb-logo">W</div>
        <strong>WordOra</strong>
        {docTitle && <span className="fb-doc-title">— {docTitle}</span>}
      </div>

      <div className="fb-titlebar-right">
        {document.fullscreenEnabled && (
          <button
            className="fb-icon"
            title={full ? 'Exit full screen' : 'Full screen'}
            onClick={toggleFullscreen}
          >
            {full ? <Copy size={15} /> : <Square size={15} />}
          </button>
        )}

        <div className="fb-user" ref={menuRef}>
          <button
            className="fb-avatar-btn"
            aria-label="Account menu"
            onClick={() => setOpen(!open)}
          >
            {user ? getInitials(name) : <UserRound size={18} />}
          </button>

          {open && (
            <div className="fb-dropdown">
              <div className="fb-dropdown-head">
                <strong>{name}</strong>
                <small>{user ? user.email || 'Signed in' : 'You are not signed in'}</small>
              </div>

              <button onClick={pick(onAccount)}>
                <UserRound size={16} /> Account
              </button>
              {user ? (
                <button onClick={pick(onLogout)}>
                  <LogOut size={16} /> Log out
                </button>
              ) : (
                <>
                  <button onClick={pick(onLogin)}>
                    <LogIn size={16} /> Log in
                  </button>
                  <button onClick={pick(onSignup)}>
                    <UserPlus size={16} /> Sign up
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default AppTitleBar;