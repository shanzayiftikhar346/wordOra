import { useState } from 'react';
import { listDocs } from '../../../../services/documentService';
import { updateProfile } from '../../../../services/authService';
import { getInitials } from '../../../../utils/helpers';

function AccountSection({ user, onUpdated, onLogout, leaveTo }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: '', username: '' });
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  if (!user) {
    return (
      <div className="fb-panel">
        <h1 className="fb-title">Account</h1>
        <div className="fb-card">
          <h3>You're not signed in</h3>
          <p className="fb-muted">
            Sign in to see your profile, edit it and manage your account security.
          </p>
          <div className="fb-actions">
            <button className="fb-primary" onClick={() => leaveTo(() => '/login')}>
              Log in
            </button>
            <button className="fb-button" onClick={() => leaveTo(() => '/signup')}>
              Sign up
            </button>
          </div>
        </div>
      </div>
    );
  }

  const displayName = user.fullName || user.username || 'Account';

  const startEdit = () => {
    setForm({ fullName: user.fullName || '', username: user.username || '' });
    setError('');
    setSaved(false);
    setEditing(true);
  };

  const save = () => {
    const fullName = form.fullName.trim();
    const username = form.username.trim();
    if (fullName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
      setError('Username must be 3–20 letters, numbers or underscores.');
      return;
    }
    const next = updateProfile({ fullName, username });
    if (!next) {
      setError('Could not save your profile. Please try again.');
      return;
    }
    onUpdated(next);
    setEditing(false);
    setSaved(true);
  };

  return (
    <div className="fb-panel">
      <h1 className="fb-title">Account</h1>

      <div className="fb-card">
        <div className="fb-hero">
          <div className="fb-avatar-lg">{getInitials(displayName)}</div>
          <div className="fb-hero-text">
            <h2>{displayName}</h2>
            <span>{user.email || 'No email on file'}</span>
          </div>
        </div>
      </div>

      <div className="fb-card">
        <h3>Profile</h3>
        {saved && <p className="fb-success">Profile saved on this device.</p>}

        {editing ? (
          <>
            <div className="fb-field">
              <label htmlFor="acc-name">Full name</label>
              <input
                id="acc-name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>
            <div className="fb-field">
              <label htmlFor="acc-username">Username</label>
              <input
                id="acc-username"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </div>
            <div className="fb-field">
              <label htmlFor="acc-email">Email (cannot be changed here)</label>
              <input id="acc-email" value={user.email || ''} disabled />
            </div>
            {error && <p className="fb-error" role="alert">{error}</p>}
            <p className="fb-muted">
              Changes are saved on this device until the server is connected.
            </p>
            <div className="fb-actions">
              <button className="fb-primary" onClick={save}>Save changes</button>
              <button className="fb-button" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </>
        ) : (
          <>
            <dl className="fb-kv">
              <dt>Full name</dt>
              <dd>{user.fullName || '—'}</dd>
              <dt>Email address</dt>
              <dd>{user.email || '—'}</dd>
              <dt>Username</dt>
              <dd>{user.username || '—'}</dd>
            </dl>
            <button className="fb-button" onClick={startEdit}>Edit profile</button>
          </>
        )}
      </div>

      <div className="fb-card">
        <h3>Change password</h3>
        <p className="fb-muted">
          Changing your password needs the WordOra server, which isn't connected yet.
        </p>
        <button className="fb-button" disabled>Change password</button>
      </div>

      <div className="fb-card">
        <h3>Privacy and security</h3>
        <p className="fb-muted">
          Your documents are stored in this browser only. You can download or delete them
          under Options, Privacy and Security.
        </p>
      </div>

      <div className="fb-card">
        <h3>Account status</h3>
        <dl className="fb-kv">
          <dt>Status</dt>
          <dd>Signed in on this device</dd>
          {user.createdAt && (
            <>
              <dt>Member since</dt>
              <dd>{new Date(user.createdAt).toLocaleDateString()}</dd>
            </>
          )}
          <dt>Documents</dt>
          <dd>{listDocs().length}</dd>
        </dl>
      </div>

      <div className="fb-card">
        <h3>Log out</h3>
        <p className="fb-muted">You will be taken back to the login page.</p>
        <button className="fb-danger" onClick={onLogout}>Log out</button>
      </div>
    </div>
  );
}

export default AccountSection;