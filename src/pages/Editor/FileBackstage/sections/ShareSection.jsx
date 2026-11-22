import { useState } from 'react';
import { Download, Mail, Copy, Link2 } from 'lucide-react';
import { exportAsWord } from '../../../../utils/exportDocument';
import { htmlToText } from '../../../../utils/helpers';
import { documentStore } from '../../../../services/documentStore';

function ShareSection({ doc, getContent, onDocUpdate }) {
  const [message, setMessage] = useState(null);
  const [token, setToken] = useState(() => (doc && doc.shared && doc.shareToken) || '');
  const [busy, setBusy] = useState(false);

  if (!doc) {
    return (
      <div className="fb-panel">
        <h1 className="fb-title">Share</h1>
        <p className="fb-muted">No document is open.</p>
      </div>
    );
  }

  const canShareByLink = documentStore.capabilities.share;
  const linkUrl = token ? `${window.location.origin}/shared/${token}` : '';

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

  // Turns the read-only link on, or makes a new one (the old link stops working)
  const makeLink = async (regenerate = false) => {
    setBusy(true);
    setMessage(null);

    try {
      const data = await documentStore.share.create(doc.id, regenerate);
      setToken(data.shareToken);
      if (onDocUpdate) {
        onDocUpdate({ shared: true, shareToken: data.shareToken, sharedAt: data.sharedAt });
      }
      setMessage({
        type: 'success',
        text: regenerate
          ? 'A new link was made. The old link no longer works.'
          : 'The link is on. Anyone who has it can read this document.',
      });
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Could not make the link.' });
    } finally {
      setBusy(false);
    }
  };

  const turnOffLink = async () => {
    setBusy(true);
    setMessage(null);

    try {
      await documentStore.share.remove(doc.id);
      setToken('');
      if (onDocUpdate) {
        onDocUpdate({ shared: false, shareToken: undefined, sharedAt: undefined });
      }
      setMessage({ type: 'success', text: 'The link was turned off.' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Could not turn the link off.' });
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(linkUrl);
      setMessage({ type: 'success', text: 'The link was copied.' });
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
        <h3>Share by link</h3>

        {!canShareByLink && (
          <p className="fb-muted">
            Sharing by link is available when you are signed in. Your documents as a guest stay in
            this browser and are private.
          </p>
        )}

        {canShareByLink && !token && (
          <>
            <p className="fb-muted">
              Make a link that anyone can open to read this document. They cannot edit it, and
              they do not need an account. You can turn the link off at any time.
            </p>
            <button
              className="fb-primary fb-with-icon"
              disabled={busy}
              onClick={() => makeLink(false)}
            >
              <Link2 size={16} /> Create link
            </button>
          </>
        )}

        {canShareByLink && token && (
          <>
            <p className="fb-muted">
              Anyone with this link can read the document, but not change it.
            </p>
            <div className="fb-field">
              <label htmlFor="share-link">Link</label>
              <input id="share-link" value={linkUrl} readOnly onFocus={(e) => e.target.select()} />
            </div>
            <div className="fb-actions">
              <button className="fb-primary fb-with-icon" onClick={copyLink}>
                <Copy size={16} /> Copy link
              </button>
              <button className="fb-button" disabled={busy} onClick={() => makeLink(true)}>
                Make a new link
              </button>
              <button className="fb-danger" disabled={busy} onClick={turnOffLink}>
                Turn off link
              </button>
            </div>
          </>
        )}
      </div>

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
        <h3>Invite specific people</h3>
        <p className="fb-muted">
          Inviting people by email, with their own access to a document, is not available yet.
          Use a link above, or send a copy.
        </p>
      </div>
    </div>
  );
}

export default ShareSection;
