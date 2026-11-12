import { useState } from 'react';

function SettingsView({ user, onSaveName, onReset, onClear }) {
  const [name, setName] = useState(user.name);

  return (
    <div className="dash-settings">
      <h2>Settings</h2>

      <div className="dash-panel">
        <h3>Profile</h3>
        <label htmlFor="display-name">Display name</label>
        <div className="dash-inline">
          <input
            id="display-name"
            className="dash-modal-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="dash-primary" onClick={() => onSaveName(name)}>
            Save
          </button>
        </div>
      </div>

      <div className="dash-panel">
        <h3>Documents</h3>
        <p className="dash-muted">
          Documents are stored in this browser only until the backend is connected.
        </p>
        <div className="dash-inline">
          <button
            className="dash-secondary"
            onClick={() =>
              window.confirm('Replace all documents with the sample documents?') && onReset()
            }
          >
            Restore sample documents
          </button>
          <button
            className="dash-danger-btn"
            onClick={() =>
              window.confirm('Delete ALL documents permanently?') && onClear()
            }
          >
            Delete all documents
          </button>
        </div>
      </div>
    </div>
  );
}

export default SettingsView;