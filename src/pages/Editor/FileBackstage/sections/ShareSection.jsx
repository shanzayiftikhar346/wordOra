import { useState } from 'react';
import { Download, Mail, Copy } from 'lucide-react';
import { exportAsWord } from '../../../../utils/exportDocument';
import { htmlToText } from '../../../../utils/helpers';

function ShareSection({ doc, getContent }) {
  const [message, setMessage] = useState(null);

  if (!doc) {
    return (
      <div className="fb-panel">
        <h1 className="fb-title">Share</h1>
        <p className="fb-muted">No document is open.</p>
      </div>
    );
  }

  const current = () => ({ ...doc, content: getContent ? getContent() : doc.content });

  const downloadCopy = () => {
    exportAsWord(current());
    setMessage({ type: 'success', text: 'A copy was downloaded. Attach it to your message.' });
  };

  const openEmail = () => {
    window.location.href = `mailto:?subject=${encodeURIComponent(doc.title)}`;
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(htmlToText(current().content));
      setMessage({ type: 'success', text: 'The document text was copied.' });
    } catch {
      setMessage({ type: 'error', text: 'Your browser did not allow copying.' });
    }
  };

  return (
    <div className="fb-panel">
      <h1 className="fb-title">Share</h1>

      {message && (
        <p
          className={message.type === 'error' ? 'fb-error' : 'fb-success'}
          role={message.type === 'error' ? 'alert' : undefined}
        >
          {message.text}
        </p>
      )}

      <div className="fb-card">
        <h3>Send a copy</h3>
        <p className="fb-muted">
          Download a copy of this document, then attach it to an email or chat message.
        </p>
        <div className="fb-actions">
          <button className="fb-primary fb-with-icon" onClick={downloadCopy}>
            <Download size={16} /> Download a copy
          </button>
          <button className="fb-button fb-with-icon" onClick={openEmail}>
            <Mail size={16} /> Open email app
          </button>
        </div>
      </div>

      <div className="fb-card">
        <h3>Copy the text</h3>
        <p className="fb-muted">
          Copies the words of the document, without formatting, so you can paste them anywhere.
        </p>
        <button className="fb-button fb-with-icon" onClick={copyText}>
          <Copy size={16} /> Copy text
        </button>
      </div>

      <div className="fb-card">
        <h3>Share with other WordOra users</h3>
        <p className="fb-muted">
          Inviting people or sharing by link needs accounts and a server that controls who can
          see each document. It isn't available yet. Until then, your documents are private to
          this browser and nothing is public.
        </p>
      </div>
    </div>
  );
}

export default ShareSection;