import { useState, useEffect } from 'react';
import { documentStore } from '../../../../services/documentStore';
import { updateProfile, changePassword, deleteAccount } from '../../../../services/authService';
import { getInitials } from '../../../../utils/helpers';

const EMPTY_PASSWORDS = { current: '', next: '', confirm: '' };

function AccountSection({ user, onUpdated, onLogout, leaveTo }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: '', username: '' });
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
  const [passwordError, setPasswordError] = useState('');
  const [passwordDone, setPasswordDone] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [docCount, setDocCount] = useState(null);

  const signedIn = Boolean(user);

  useEffect(() => {
    if (!signedIn) return undefined;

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
  }, [signedIn]);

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

  const save = async () => {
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

    setSaving(true);
    setError('');

    try {
      const next = await updateProfile({ fullName, username });
      onUpdated(next);
      setEditing(false);
      setSaved(true);
    } catch (err) {
      setError(err.message || 'Could not save your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async () => {
    setPasswordDone('');

    if (!passwords.current) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (passwords.next.length < 8) {
      setPasswordError('The new password must be at least 8 characters.');
      return;
    }
    if (passwords.next !== passwords.confirm) {
      setPasswordError('The new passwords do not match.');
      return;
    }

    setPasswordBusy(true);
    setPasswordError('');

    try {
      const text = await changePassword({
        currentPassword: passwords.current,
        newPassword: passwords.next,
      });
      setPasswordDone(text || 'Your password was changed.');
      setPasswordOpen(false);
      setPasswords(EMPTY_PASSWORDS);
    } catch (err) {
      setPasswordError(err.message || 'Could not change your password. Please try again.');
    } finally {
      setPasswordBusy(false);
    }
  };

  const removeAccount = async () => {
    if (!deletePassword) {
      setDeleteError('Please enter your password.');
      return;
    }
    if (
      !window.confirm('Delete your account and ALL of your documents? This cannot be undone.')
    ) {
      return;
    }

    setDeleteBusy(true);
    setDeleteError('');

    try {
      await deleteAccount(deletePassword);
      onUpdated(null);
      leaveTo(() => '/login');
    } catch (err) {
      setDeleteError(err.message || 'Could not delete your account. Please try again.');
      setDeleteBusy(false);
    }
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
        {saved && <p className="fb-success">Profile saved.</p>}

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
            <div className="fb-actions">
              <button className="fb-primary" onClick={save} disabled={saving}>
                {saving ? 'Saving…' : 'Save changes'}
              </button>
              <button className="fb-button" onClick={() => setEditing(false)} disabled={saving}>
                Cancel
              </button>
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
        {passwordDone && <p className="fb-success">{passwordDone}</p>}

        {passwordOpen ? (
          <>
            <div className="fb-field">
              <label htmlFor="acc-current-password">Current password</label>
              <input
                id="acc-current-password"
                type="password"
                autoComplete="current-password"
                value={passwords.current}
                onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
              />
            </div>
            <div className="fb-field">
              <label htmlFor="acc-new-password">New password</label>
              <input
                id="acc-new-password"
                type="password"
                autoComplete="new-password"
                value={passwords.next}
                onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
              />
            </div>
            <div className="fb-field">
              <label htmlFor="acc-confirm-password">Confirm new password</label>
              <input
                id="acc-confirm-password"
                type="password"
                autoComplete="new-password"
                value={passwords.confirm}
                onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
              />
            </div>
            {passwordError && <p className="fb-error" role="alert">{passwordError}</p>}
            <p className="fb-muted">
              Other devices where you are signed in will be signed out.
            </p>
            <div className="fb-actions">
              <button className="fb-primary" onClick={savePassword} disabled={passwordBusy}>
                {passwordBusy ? 'Saving…' : 'Change password'}
              </button>
              <button
                className="fb-button"
                disabled={passwordBusy}
                onClick={() => {
                  setPasswordOpen(false);
                  setPasswords(EMPTY_PASSWORDS);
                  setPasswordError('');
                }}
              >
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="fb-muted">
              Choose a new password. You need your current password to do this.
            </p>
            <button
              className="fb-button"
              onClick={() => {
                setPasswordDone('');
                setPasswordOpen(true);
              }}
            >
              Change password
            </button>
          </>
        )}
      </div>

      <div className="fb-card">
        <h3>Privacy and security</h3>
        <p className="fb-muted">
          Your documents are saved in your WordOra account on the server, so you can open them
          on any device you sign in on. Only you can see them. You can download or delete them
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
          <dd>{docCount === null ? '…' : docCount}</dd>
        </dl>
      </div>

      <div className="fb-card">
        <h3>Log out</h3>
        <p className="fb-muted">You will be taken back to the login page.</p>
        <button className="fb-danger" onClick={onLogout}>Log out</button>
      </div>

      <div className="fb-card">
        <h3>Delete account</h3>
        <p className="fb-muted">
          This deletes your account and every document in it, for good. It cannot be undone.
        </p>

        {deleteOpen ? (
          <>
            <div className="fb-field">
              <label htmlFor="acc-delete-password">Enter your password to confirm</label>
              <input
                id="acc-delete-password"
                type="password"
                autoComplete="current-password"
                value={deletePassword}
                onChange={(e) => {
                  setDeletePassword(e.target.value);
                  setDeleteError('');
                }}
              />
            </div>
            {deleteError && <p className="fb-error" role="alert">{deleteError}</p>}
            <div className="fb-actions">
              <button className="fb-danger" onClick={removeAccount} disabled={deleteBusy}>
                {deleteBusy ? 'Deleting…' : 'Delete my account'}
              </button>
              <button
                className="fb-button"
                disabled={deleteBusy}
                onClick={() => {
                  setDeleteOpen(false);
                  setDeletePassword('');
                  setDeleteError('');
                }}
              >
                Cancel
              </button>
            </div>
          </>
        ) : (
          <button className="fb-danger" onClick={() => setDeleteOpen(true)}>
            Delete account…
          </button>
        )}
      </div>
    </div>
  );
}

export default AccountSection;
