import { useState } from 'react';
import { Search, Bell, Plus } from 'lucide-react';
import { getInitials } from '../../../utils/helpers';
import { getSettings } from '../../../services/settingsService';

const starterNotifications = [
  { id: 1, text: 'Welcome to WordOra! Create your first document from a template.', read: false },
  { id: 2, text: 'Tip: star a document to find it quickly under Starred.', read: false },
  { id: 3, text: 'Deleted documents stay in Trash until you empty it.', read: true },
];

function Header({ user, query, onQuery, onNew }) {
  const [open, setOpen] = useState(false);
  // const [notes, setNotes] = useState(starterNotifications);
  const [notes, setNotes] = useState(() =>
  getSettings().showTips ? starterNotifications : []
);
  const unread = notes.filter((n) => !n.read).length;

  return (
    <header className="dash-header">
      <div className="dash-welcome">
        <h1>Welcome back, {user.name}</h1>
        <p>Pick up where you left off or start something new.</p>
      </div>

      <div className="dash-search">
        <Search size={16} />
        <input
          type="text"
          placeholder="Search documents"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
        />
      </div>

      <div className="dash-header-actions">
        <div className="dash-notif-wrap">
          <button
            className="dash-icon-btn"
            onClick={() => setOpen(!open)}
            aria-label="Notifications"
          >
            <Bell size={20} />
            {unread > 0 && <span className="dash-badge">{unread}</span>}
          </button>

          {open && (
            <div className="dash-popover">
              <div className="dash-popover-head">
                <strong>Notifications</strong>
                <button
                  className="dash-link"
                  onClick={() => setNotes(notes.map((n) => ({ ...n, read: true })))}
                >
                  Mark all as read
                </button>
              </div>
              {notes.map((n) => (
                <p key={n.id} className={`dash-note ${n.read ? '' : 'unread'}`}>
                  {n.text}
                </p>
              ))}
              {notes.length === 0 && <p className="dash-note">You're all caught up.</p>}
            </div>
          )}
        </div>

        <button className="dash-primary" onClick={onNew}>
          <Plus size={16} /> New Document
        </button>

        <div className="dash-avatar" title={user.name}>
          {getInitials(user.name)}
        </div>
      </div>
    </header>
  );
}

export default Header;