import { House, FileText, Clock, Star, Trash2, UserRound } from 'lucide-react';
import { getInitials } from '../../../utils/helpers';

const items = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'documents', label: 'My Documents', icon: FileText },
  { id: 'recent', label: 'Recent Documents', icon: Clock },
  { id: 'starred', label: 'Starred Documents', icon: Star },
  { id: 'trash', label: 'Trash', icon: Trash2 },
];

function Sidebar({ active, onChange, session, onLogin, counts, open }) {
  const name = session ? session.fullName || session.username || 'Account' : '';

  return (
    <aside className={`dash-sidebar ${open ? 'open' : ''}`}>
      <nav className="dash-nav">
        {items.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`dash-nav-item ${active === id ? 'active' : ''}`}
            onClick={() => onChange(id)}
          >
            <Icon size={19} />
            <span>{label}</span>
            {counts[id] > 0 && <span className="dash-count">{counts[id]}</span>}
          </button>
        ))}
      </nav>

      {session ? (
        <div className="dash-profile">
          <div className="dash-avatar">{getInitials(name)}</div>
          <div className="dash-profile-text">
            <strong>{name}</strong>
            <small>{session.email || 'Signed in'}</small>
          </div>
        </div>
      ) : (
        <div className="dash-profile">
          <div className="dash-avatar">
            <UserRound size={18} />
          </div>
          <div className="dash-profile-text">
            <strong>Guest</strong>
            <button className="dash-link" onClick={onLogin}>
              Log in to your account
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}

export default Sidebar;