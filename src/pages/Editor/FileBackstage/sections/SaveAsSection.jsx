import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { duplicateDoc } from '../../../../services/documentService';

function SaveAsSection({ doc, getContent, onRename }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState('copy');
  const [name, setName] = useState(() => (doc ? `${doc.title} - Copy` : ''));
  const [message, setMessage] = useState(null);

  if (!doc) {
    return (
      <div className="fb-panel">
        <h1 className="fb-title">Save As</h1>
        <p className="fb-muted">No document is open.</p>
      </div>
    );
  }

  const changeMode = (next) => {
    setMode(next);
    setName(next === 'copy' ? `${doc.title} - Copy` : doc.title);
    setMessage(null);
  };

  const submit = (event) => {
    event.preventDefault();
    const title = name.trim();

    if (!title) {
      setMessage({ type: 'error', text: 'Please enter a document name.' });
      return;
    }
    if (title.length > 100) {
      setMessage({ type: 'error', text: 'The name can be at most 100 characters.' });
      return;
    }

    if (mode === 'rename') {
      if (!onRename) {
        setMessage({ type: 'error', text: "Renaming isn't available on this page." });
        return;
      }
      const ok = onRename(title) === true;
      setMessage(
        ok
          ? { type: 'success', text: `Renamed to "${title}" and saved.` }
          : { type: 'error', text: 'Could not rename the document. Please try again.' }
      );
      return;
    }

    const content = getContent ? getContent() : doc.content;
    const copy = duplicateDoc(doc, title, content);
    if (!copy) {
      setMessage({ type: 'error', text: 'Could not create the copy. Please try again.' });
      return;
    }
    navigate(`/editor/${copy.id}`);
  };

  return (
    <div className="fb-panel">
      <h1 className="fb-title">Save As</h1>

      <form className="fb-card" onSubmit={submit}>
        <div className="fb-field">
          <label>What do you want to do?</label>
          <div className="fb-radio-col">
            <label>
              <input
                type="radio"
                name="saveas-mode"
                checked={mode === 'copy'}
                onChange={() => changeMode('copy')}
              />
              Save as a copy (a new document)
            </label>
            <label>
              <input
                type="radio"
                name="saveas-mode"
                checked={mode === 'rename'}
                onChange={() => changeMode('rename')}
              />
              Rename this document
            </label>
          </div>
        </div>

        <div className="fb-field">
          <label htmlFor="saveas-name">Document name</label>
          <input
            id="saveas-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </div>

        <p className="fb-muted">
          {mode === 'copy'
            ? 'The copy gets its own ID and includes your current text. The original keeps its last saved version.'
            : 'The document keeps its ID and is saved under the new name.'}
        </p>

        {message && (
          <p
            className={message.type === 'error' ? 'fb-error' : 'fb-success'}
            role={message.type === 'error' ? 'alert' : undefined}
          >
            {message.text}
          </p>
        )}

        <button type="submit" className="fb-primary">
          {mode === 'copy' ? 'Create copy' : 'Rename and save'}
        </button>
      </form>
    </div>
  );
}

export default SaveAsSection;