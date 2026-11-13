import {
  ArrowLeft, House, FilePlus, FolderOpen, Share2, Info, Save,
  Copy, History, Printer, Download, X, User, Settings,
} from 'lucide-react';

const groups = [
  [
    { id: 'home', label: 'Home', icon: House },
    { id: 'new', label: 'New', icon: FilePlus },
    { id: 'open', label: 'Open', icon: FolderOpen },
    { id: 'share', label: 'Share', icon: Share2 },
  ],
  [
    { id: 'info', label: 'Info', icon: Info },
    { id: 'save', label: 'Save', icon: Save },
    { id: 'saveas', label: 'Save As', icon: Copy },
    // { id: 'history', label: 'History', icon: History },
    { id: 'history', label: 'History', icon: History, muted: true },
    { id: 'print', label: 'Print', icon: Printer },
    { id: 'export', label: 'Export', icon: Download },
    { id: 'close', label: 'Close', icon: X },
  ],
  [
    { id: 'account', label: 'Account', icon: User },
    { id: 'options', label: 'Options', icon: Settings },
  ],
];

function BackstageSidebar({ active, onChange, onBack }) {
  return (
    <aside className="fb-sidebar">
      <button className="fb-back" onClick={onBack} aria-label="Back to document">
        <ArrowLeft size={22} />
      </button>

            {groups.map((group, index) => (
        <div key={index} className="fb-group">
          {group.map(({ id, label, icon: Icon, muted }) => (
            <button
              key={id}
              className={`fb-nav-item ${active === id ? 'active' : ''} ${
                muted ? 'muted' : ''
              } ${index === 0 ? '' : 'no-icon'}`}
              onClick={() => onChange(id)}
            >
              {index === 0 && <Icon size={19} />}
              <span>{label}</span>
            </button>
          ))}
        </div>
      ))}
    </aside>
  );
}

export default BackstageSidebar;