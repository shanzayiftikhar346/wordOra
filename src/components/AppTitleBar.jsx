import { useState, useEffect, useRef } from 'react';
import {
  UserRound, Minus, Square, Copy, X, LogIn, UserPlus, LogOut, Settings, Menu,
} from 'lucide-react';
import { getInitials } from '../utils/helpers';
import './AppTitleBar.css';

function AppTitleBar({
  user,
  docTitle,
  onAccount,
  onSettings,
  onLogin,
  onSignup,
  onLogout,
  onMinimize,
  onClose,
  closeTitle,
  onMenu,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [full, setFull] = useState(!!document.fullscreenElement);
  const menuRef = useRef(null);

  useEffect(() => {
    const onFullscreen = () => setFull(!!document.fullscreenElement);
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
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
    setMenuOpen(false);
    action();
  };

  const name = user ? user.fullName || user.username || 'Account' : 'Guest';
  const canFullscreen = document.fullscreenEnabled;

  return (
    <header className="tb-bar">
      <div className="tb-left">
        {onMenu && (
          <button className="tb-menu-btn" aria-label="Menu" title="Menu" onClick={onMenu}>
            <Menu size={22} />
          </button>
        )}

        <div className="tb-brand">
          <div className="tb-logo">W</div>
          <span className="tb-name">WordOra</span>
        </div>
        {docTitle && <span className="tb-doc">{docTitle}</span>}
      </div>

      <div className="tb-right">
        <div className="tb-profile" ref={menuRef}>
          <button
            className="tb-avatar"
            title="Account"
            aria-label="Account menu"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {user ? getInitials(name) : <UserRound size={19} />}
          </button>

          {menuOpen && (
            <div className="tb-menu">
              <div className="tb-menu-head">
                <strong>{name}</strong>
                <small>{user ? user.email || 'Signed in' : 'You are not signed in'}</small>
              </div>

              {onAccount && (
                <button onClick={pick(onAccount)}>
                  <UserRound size={16} /> Account
                </button>
              )}
              {onSettings && (
                <button onClick={pick(onSettings)}>
                  <Settings size={16} /> Settings
                </button>
              )}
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

        {(onMinimize || onClose || canFullscreen) && <span className="tb-divider" />}

        <div className="tb-controls">
          {onMinimize && (
            <button title="Minimize" onClick={onMinimize}>
              <Minus size={16} />
            </button>
          )}
          {canFullscreen && (
            <button
              title={full ? 'Restore' : 'Maximize (full screen)'}
              onClick={toggleFullscreen}
            >
              {full ? <Copy size={14} /> : <Square size={14} />}
            </button>
          )}
          {onClose && (
            <button
              className="tb-close"
              title={closeTitle || 'Close document'}
              onClick={onClose}
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export default AppTitleBar;