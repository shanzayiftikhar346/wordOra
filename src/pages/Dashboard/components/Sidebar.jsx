import { House, FileText, Clock, Star, Trash2, Settings } from 'lucide-react';
import { getInitials } from '../../../utils/helpers';
import logo from '../../../assets/illus.png';

const items = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'documents', label: 'My Documents', icon: FileText },
  { id: 'recent', label: 'Recent Documents', icon: Clock },
  { id: 'starred', label: 'Starred Documents', icon: Star },
  { id: 'trash', label: 'Trash', icon: Trash2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function Sidebar({ active, onChange, user, counts }) {
  return (
    <aside className="dash-sidebar">
      <div className="dash-brand">
        {/* <img className="dash-logo" src={logo} alt="WordOra logo" /> */}
        <div className="dash-logo">W</div>
        <span>WordOra</span>
      </div>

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

      <div className="dash-profile">
        <div className="dash-avatar">{getInitials(user.name)}</div>
        <div className="dash-profile-text">
          <strong>{user.name}</strong>
          <small>WordOra account</small>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;