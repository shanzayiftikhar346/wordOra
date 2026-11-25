import { useState } from 'react';
import { Search, Bell, Plus } from 'lucide-react';
import { getSettings } from '../../../services/settingsService';

// Short tips. These are not notifications about your account or documents, so there is no
// "unread" count; they can be turned off in Settings (Show tips).
const tips = [
  'Create your first document from a template, or start a spreadsheet from the row below it.',
  'Star a document to find it quickly under Starred.',
  'Deleted documents stay in Trash until you empty it.',
  'Guest documents are stored in this browser only. Sign in to keep them in your account.',
];

function Header({ session, query, onQuery, onNew }) {
  const [open, setOpen] = useState(false);
  const [showTips] = useState(() => getSettings().showTips);

  const name = session ? session.fullName || session.username : '';

  return (
    <header className="dash-header">
      <div className="dash-welcome">
        <h1>{name ? `Welcome back, ${name}` : 'Welcome to WordOra'}</h1>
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
            aria-label="Tips"
            title="Tips"
            aria-expanded={open}
          >
            <Bell size={20} />
          </button>

          {open && (
            <div className="dash-popover">
              <div className="dash-popover-head">
                <strong>Tips</strong>
              </div>
              {showTips &&
                tips.map((text) => (
                  <p key={text} className="dash-note">
                    {text}
                  </p>
                ))}
              {!showTips && (
                <p className="dash-note">Tips are turned off. You can turn them on in Settings.</p>
              )}
            </div>
          )}
        </div>

        <button className="dash-primary" onClick={onNew}>
          <Plus size={16} /> New Document
        </button>
      </div>
    </header>
  );
}

export default Header;