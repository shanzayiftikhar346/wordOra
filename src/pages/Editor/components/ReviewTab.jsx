import { useState, useEffect, useRef } from 'react';
import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup, RibbonCol } from '../ribbon/RibbonLayout';

import FieldDialog from '../../../components/insertFeatures/FieldDialog';
import Modal, { MenuList, MenuItem, MenuSeparator } from '../../../components/tabFeatures/Modal';
import { useStore } from '../../../components/tabFeatures/featureStore';
import { docText, openExternal, readFileText } from '../../../components/tabFeatures/editorUtils';
import { getSession } from '../../../services/authService';
import {
  reviewStore,
  commentsStore,
  LANGUAGES,
  currentAuthor,
  addComment,
  listComments,
  commentsAt,
  removeComment,
  updateComment,
  stepComment,
  resolveChanges,
  stepChange,
  countWords,
  checkWriting,
  applyFix,
  lookupSynonyms,
  wordAtCursor,
  translateText,
  diffTexts,
  protectDocument,
  unprotectDocument,
  setupReviewFeatures
} from '../../../components/tabFeatures/reviewFeatures';

import '../../../components/tabFeatures/tabFeatures.css';

const fmtDate = (iso) => {
  try {
    return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

/* ---------- Word Count ---------- */
function WordCountDialog({ quill, pages, onClose }) {
  const all = countWords(docText(quill));
  const sel = quill.getSelection();
  const part = sel && sel.length > 0 ? countWords(quill.getText(sel.index, sel.length)) : null;

  const row = (label, a, b) => (
    <tr key={label}>
      <td>{label}</td>
      <td className="wo-num">{a}</td>
      {part && <td className="wo-num">{b}</td>}
    </tr>
  );

  return (
    <Modal title="Word Count" width={380} onClose={onClose}>
      <table className="wo-data-table wo-count-table">
        <thead>
          <tr><th /><th>Document</th>{part && <th>Selection</th>}</tr>
        </thead>
        <tbody>
          {row('Pages', pages, '')}
          {row('Words', all.words, part && part.words)}
          {row('Characters (no spaces)', all.charsNoSpaces, part && part.charsNoSpaces)}
          {row('Characters (with spaces)', all.chars, part && part.chars)}
          {row('Paragraphs', all.paragraphs, part && part.paragraphs)}
          {row('Lines', all.lines, part && part.lines)}
        </tbody>
      </table>
    </Modal>
  );
}

/* ---------- Spelling & Grammar ---------- */
function ProofingDialog({ quill, onClose }) {
  const { spell, lang } = useStore(reviewStore);
  const [, setTick] = useState(0);
  const issues = checkWriting(docText(quill));

  const go = (issue) => {
    quill.setSelection(issue.index, issue.length);
  };

  const fix = (issue) => {
    applyFix(quill, issue);
    setTick((n) => n + 1);
  };

  const fixAll = () => {
    // from the end so earlier positions stay valid
    [...issues].reverse().forEach((i) => applyFix(quill, i));
    setTick((n) => n + 1);
  };

  return (
    <Modal
      title="Spelling & Grammar"
      width={560}
      onClose={onClose}
      buttons={(
        <>
          <button type="button" disabled={!issues.length} onClick={fixAll}>Fix All</button>
          <button type="button" className="dialog-primary" onClick={onClose}>Close</button>
        </>
      )}
    >
      <label className="wo-check-row">
        <input
          type="checkbox"
          checked={spell}
          onChange={(e) => reviewStore.set({ spell: e.target.checked })}
        />
        Check spelling as I type (red wavy underline, language: {lang})
      </label>

      <div className="wo-form-title">Writing checks ({issues.length})</div>
      <div className="wo-issue-list">
        {issues.length === 0 && <div className="wo-empty">No problems found.</div>}
        {issues.map((issue, i) => (
          <div key={i} className="wo-source-row">
            <div>
              <strong>{issue.kind}</strong>
              <div className="wo-source-entry">{issue.note}</div>
            </div>
            <span className="wo-row-actions">
              <button type="button" className="wo-link-btn" onClick={() => go(issue)}>Show</button>
              <button type="button" className="wo-link-btn" onClick={() => fix(issue)}>Fix</button>
            </span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

/* ---------- Thesaurus ---------- */
function ThesaurusDialog({ quill, target, onClose }) {
  const [word, setWord] = useState(target.word);
  const [range, setRange] = useState({ index: target.index, length: target.length });
  const synonyms = lookupSynonyms(word);

  const replace = (syn) => {
    if (!range.length) return;
    const fmt = quill.getFormat(range.index, 1);
    quill.deleteText(range.index, range.length, 'user');
    quill.insertText(range.index, syn, fmt, 'user');
    setRange({ index: range.index, length: syn.length });
    setWord(syn);
  };

  return (
    <Modal title="Thesaurus" width={420} onClose={onClose}>
      <label className="link-field">
        <span>Look up</span>
        <input autoFocus value={word} onChange={(e) => setWord(e.target.value)} />
      </label>
      <div className="wo-chip-row">
        {synonyms.length === 0 && (
          <div className="wo-empty">
            {word.trim() ? 'No synonyms in the built-in word list.' : 'Select or type a word.'}
          </div>
        )}
        {synonyms.map((s) => (
          <button
            key={s}
            type="button"
            className="wo-chip-btn"
            title={range.length ? 'Replace the word in the document' : 'Select a word in the document to replace it'}
            onClick={() => replace(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="wo-hint">
        Uses a small built-in word list. A full thesaurus needs the dictionary service (not connected yet).
      </div>
    </Modal>
  );
}

/* ---------- Translate ---------- */
function TranslateDialog({ quill, target, onClose }) {
  const [text, setText] = useState(target.text);
  const [lang, setLang] = useState('fr');
  const [result, setResult] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setMessage('');
    try {
      setResult(await translateText(text, lang));
    } catch (e) {
      setResult('');
      setMessage(
        e.message === 'NOT_CONNECTED'
          ? 'The translation service is not connected yet. Use “Open in Google Translate” for now.'
          : 'The translation failed. Please try again.'
      );
    }
    setBusy(false);
  };

  return (
    <Modal
      title="Translate"
      width={520}
      onClose={onClose}
      buttons={(
        <>
          <button
            type="button"
            disabled={!result || !target.length}
            onClick={() => {
              quill.deleteText(target.index, target.length, 'user');
              quill.insertText(target.index, result, 'user');
              onClose();
            }}
          >
            Replace Selection
          </button>
          <button type="button" className="dialog-primary" onClick={onClose}>Close</button>
        </>
      )}
    >
      <label className="link-field">
        <span>Text</span>
        <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <label className="link-field">
        <span>Translate to</span>
        <select value={lang} onChange={(e) => setLang(e.target.value)}>
          {[['fr', 'French'], ['de', 'German'], ['es', 'Spanish'], ['it', 'Italian'], ['ar', 'Arabic'],
            ['ur', 'Urdu'], ['hi', 'Hindi'], ['zh-CN', 'Chinese (Simplified)'], ['ja', 'Japanese'], ['en', 'English']]
            .map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <div className="wo-research-actions">
        <button type="button" className="wo-small-primary" disabled={busy || !text.trim()} onClick={run}>
          {busy ? 'Translating…' : 'Translate'}
        </button>
        <button
          type="button"
          className="wo-link-btn"
          disabled={!text.trim()}
          onClick={() => openExternal(
            `https://translate.google.com/?sl=auto&tl=${encodeURIComponent(lang)}&text=${encodeURIComponent(text)}&op=translate`
          )}
        >
          Open in Google Translate
        </button>
      </div>
      {message && <div className="link-error">{message}</div>}
      {result && <div className="wo-result-box">{result}</div>}
    </Modal>
  );
}

/* ---------- Comments panel ---------- */
function CommentsDialog({ quill, onClose }) {
  const { items } = useStore(commentsStore);
  const runs = listComments(quill);
  const [, setTick] = useState(0);

  return (
    <Modal title={`Comments (${runs.length})`} width={560} onClose={onClose}>
      <div className="wo-issue-list">
        {runs.length === 0 && <div className="wo-empty">There are no comments in this document.</div>}
        {runs.map((run) => {
          const c = items[run.value] || { text: '', author: '', date: '', resolved: false };
          return (
            <div key={run.value + run.index} className={'wo-comment-card' + (c.resolved ? ' resolved' : '')}>
              <div className="wo-comment-head">
                <strong>{c.author || 'Unknown'}</strong>
                <span>{fmtDate(c.date)}{c.resolved ? ' · Resolved' : ''}</span>
              </div>
              <div className="wo-comment-quote">“{quill.getText(run.index, Math.min(run.length, 80))}”</div>
              <textarea
                rows={2}
                value={c.text}
                onChange={(e) => updateComment(run.value, { text: e.target.value })}
              />
              <div className="wo-row-actions">
                <button type="button" className="wo-link-btn" onClick={() => quill.setSelection(run.index, run.length)}>Show</button>
                <button type="button" className="wo-link-btn" onClick={() => updateComment(run.value, { resolved: !c.resolved })}>
                  {c.resolved ? 'Reopen' : 'Resolve'}
                </button>
                <button
                  type="button"
                  className="wo-link-btn"
                  onClick={() => { removeComment(quill, run); setTick((n) => n + 1); }}
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

/* ---------- Compare ---------- */
function CompareDialog({ quill, onClose }) {
  const fileRef = useRef(null);
  const [result, setResult] = useState(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const pick = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      let original = await readFileText(file);
      if (/\.html?$/i.test(file.name)) {
        original = new DOMParser().parseFromString(original, 'text/html').body.textContent || '';
      }
      const revised = docText(quill).replace(/￼/g, '');
      const diff = diffTexts(original.replace(/\r\n/g, '\n'), revised);
      if (!diff) {
        setError('These documents are too large to compare here.');
        return;
      }
      setName(file.name);
      setResult(diff);
    } catch (err) {
      setError(err.message);
    }
  };

  const added = result ? result.filter((r) => r.type === 'add').length : 0;
  const removed = result ? result.filter((r) => r.type === 'del').length : 0;

  return (
    <Modal
      title="Compare Documents"
      width={680}
      onClose={onClose}
      buttons={(
        <>
          <button type="button" onClick={() => fileRef.current.click()}>Choose Original File…</button>
          <button type="button" className="dialog-primary" onClick={onClose}>Close</button>
        </>
      )}
    >
      <input ref={fileRef} type="file" accept=".txt,.md,.html,.htm,.csv,text/*" style={{ display: 'none' }} onChange={pick} />
      <div className="wo-hint">
        Choose the ORIGINAL version (a .txt, .md or .html file). It is compared with the document you have open.
      </div>
      {error && <div className="link-error">{error}</div>}
      {result && (
        <>
          <div className="wo-form-title">
            “{name}” → this document: {added} added part{added === 1 ? '' : 's'}, {removed} removed part{removed === 1 ? '' : 's'}
          </div>
          <div className="wo-diff">
            {result.map((r, i) => (
              <span key={i} className={'wo-diff-' + r.type}>{r.text}</span>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}

/* ---------- Protect Document ---------- */
function ProtectDialog({ locked, onClose }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    try {
      if (locked) {
        if (!(await unprotectDocument(password))) {
          setError('That password is not correct.');
          return;
        }
      } else {
        if (password.length < 4) { setError('Use at least 4 characters.'); return; }
        if (password !== confirm) { setError('The passwords do not match.'); return; }
        await protectDocument(password);
      }
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="dialog-overlay">
      <form className="dialog" role="dialog" aria-modal="true" onSubmit={submit}>
        <h3>{locked ? 'Unprotect Document' : 'Protect Document'}</h3>
        <label className="link-field">
          <span>Password</span>
          <input type="password" autoFocus value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }} />
        </label>
        {!locked && (
          <label className="link-field">
            <span>Confirm password</span>
            <input type="password" value={confirm} onChange={(e) => { setConfirm(e.target.value); setError(''); }} />
          </label>
        )}
        <div className="link-error">{error}</div>
        {!locked && (
          <div className="wo-hint">
            The document becomes read-only in this browser until the password is entered.
            Server-side protection is not connected yet.
          </div>
        )}
        <div className="dialog-buttons">
          <button type="submit" className="dialog-primary">{locked ? 'Unprotect' : 'Protect'}</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

/* ---------- Comment bubble (shown while the caret is in commented text) ---------- */
function CommentBubble({ quill, items }) {
  const [run, setRun] = useState(null);

  useEffect(() => {
    if (!quill) return undefined;
    const update = (range) => {
      if (!range) { setRun(null); return; }
      setRun(commentsAt(quill, range.index, range.length)[0] || null);
    };
    quill.on('selection-change', update);
    return () => quill.off('selection-change', update);
  }, [quill]);

  if (!run || !items[run.value]) return null;
  const c = items[run.value];

  return (
    <div className="wo-comment-bubble" onMouseDown={(e) => e.preventDefault()}>
      <div className="wo-comment-head">
        <strong>{c.author || 'Unknown'}</strong>
        <span>{fmtDate(c.date)}{c.resolved ? ' · Resolved' : ''}</span>
      </div>
      <div className="wo-comment-text">{c.text}</div>
      <div className="wo-row-actions">
        <button type="button" className="wo-link-btn" onClick={() => updateComment(run.value, { resolved: !c.resolved })}>
          {c.resolved ? 'Reopen' : 'Resolve'}
        </button>
        <button type="button" className="wo-link-btn" onClick={() => { removeComment(quill, run); setRun(null); }}>
          Delete
        </button>
      </div>
    </div>
  );
}

/* ====================================================================== */

function ReviewTab({ quill, pageCount = 1 }) {
  const review = useStore(reviewStore);
  const comments = useStore(commentsStore);
  const [dialog, setDialog] = useState(null);
  const [target, setTarget] = useState(null); // data captured when a dialog is opened

  useEffect(() => {
    if (quill) setupReviewFeatures(quill);
  }, [quill]);

  const locked = review.restricted || review.protectedDoc;

  const open = (name, data) => {
    if (!quill) return;
    setTarget(data || null);
    setDialog(name);
  };

  const tooLocked = () => {
    if (locked) { window.alert('The document is read-only. Turn off Restrict Editing or Unprotect it first.'); return true; }
    return false;
  };

  const newComment = () => {
    if (!quill || tooLocked()) return;
    const range = quill.getSelection(true);
    if (!range || range.length === 0) {
      window.alert('Select the text you want to comment on first.');
      return;
    }
    open('newcomment', { index: range.index, length: range.length });
  };

  const deleteComment = (all) => {
    if (!quill || tooLocked()) return;
    if (all) {
      const runs = listComments(quill);
      if (!runs.length) { window.alert('There are no comments in this document.'); return; }
      if (!window.confirm(`Delete all ${runs.length} comment${runs.length === 1 ? '' : 's'}?`)) return;
      [...runs].reverse().forEach((run) => removeComment(quill, run));
      return;
    }
    const r = quill.getSelection(true);
    const hit = commentsAt(quill, r.index, r.length)[0];
    if (!hit) { window.alert('Place the cursor in commented text first.'); return; }
    removeComment(quill, hit);
  };

  const step = (fn, dir, none) => {
    if (!quill) return;
    if (!fn(quill, dir)) window.alert(none);
  };

  const resolve = (accept, all) => {
    if (!quill || tooLocked()) return;
    if (!resolveChanges(quill, accept, all)) window.alert('There are no tracked changes to ' + (accept ? 'accept.' : 'reject.'));
  };

  const toggleTracking = () => {
    if (tooLocked()) return;
    reviewStore.set({ tracking: !review.tracking });
    if (quill) quill.focus();
  };

  return (
    <>
      <RibbonGroup title="Proofing">
        <RibbonButton
          size="big"
          icon="spell"
          label="Spelling & Grammar"
          tip="Check spelling and common writing mistakes"
          onClick={() => open('proofing')}
        />
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="wordcount"
            label="Word Count"
            tip="Count words, characters, paragraphs and pages"
            onClick={() => open('wordcount')}
          />
          <RibbonButton
            showLabel
            wide
            icon="thesaurus"
            label="Thesaurus"
            tip="Find another word"
            onClick={() => quill && open('thesaurus', wordAtCursor(quill))}
          />
        </RibbonCol>
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="translate"
            label="Translate"
            tip="Translate the selected text"
            onClick={() => {
              if (!quill) return;
              const r = quill.getSelection(true);
              open('translate', {
                index: r.index,
                length: r.length,
                text: r.length ? quill.getText(r.index, r.length) : ''
              });
            }}
          />
          <RibbonButton
            showLabel
            wide
            icon="globe"
            label="Set Proofing Language"
            tip={`Language for spell checking: ${review.lang}`}
            popup={(close) => (
              <MenuList>
                {LANGUAGES.map(([code, label]) => (
                  <MenuItem
                    key={code}
                    active={review.lang === code}
                    onClick={() => { reviewStore.set({ lang: code }); close(); }}
                  >
                    {label}
                  </MenuItem>
                ))}
              </MenuList>
            )}
          />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Comments">
        <RibbonButton
          size="big"
          icon="newcomment"
          label="New Comment"
          tip="Comment on the selected text"
          onClick={newComment}
        />
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="delcomment"
            label="Delete"
            tip="Delete the comment at the cursor"
            popup={(close) => (
              <MenuList>
                <MenuItem onClick={() => { close(); deleteComment(false); }}>Delete This Comment</MenuItem>
                <MenuItem onClick={() => { close(); deleteComment(true); }}>Delete All Comments</MenuItem>
              </MenuList>
            )}
          />
          <RibbonButton
            showLabel
            wide
            icon="chevleft"
            label="Previous"
            onClick={() => step(stepComment, -1, 'There are no comments in this document.')}
          />
          <RibbonButton
            showLabel
            wide
            icon="chevright"
            label="Next"
            onClick={() => step(stepComment, 1, 'There are no comments in this document.')}
          />
        </RibbonCol>
        <RibbonButton
          size="big"
          icon="newcomment"
          label="Show Comments"
          tip="List every comment"
          onClick={() => open('comments')}
        />
      </RibbonGroup>

      <RibbonGroup title="Tracking">
        <RibbonButton
          size="big"
          icon="track"
          label="Track Changes"
          tip={review.tracking ? 'Tracking is ON: click to turn off' : 'Mark every change you make'}
          active={review.tracking}
          onClick={toggleTracking}
        />
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="accept"
            label="Accept"
            tip="Keep the change at the cursor"
            popup={(close) => (
              <MenuList>
                <MenuItem onClick={() => { close(); resolve(true, false); }}>Accept This Change</MenuItem>
                <MenuItem onClick={() => { close(); resolve(true, true); }}>Accept All Changes</MenuItem>
              </MenuList>
            )}
          />
          <RibbonButton
            showLabel
            wide
            icon="reject"
            label="Reject"
            tip="Undo the change at the cursor"
            popup={(close) => (
              <MenuList>
                <MenuItem onClick={() => { close(); resolve(false, false); }}>Reject This Change</MenuItem>
                <MenuItem onClick={() => { close(); resolve(false, true); }}>Reject All Changes</MenuItem>
              </MenuList>
            )}
          />
        </RibbonCol>
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="chevleft"
            label="Previous Change"
            onClick={() => step(stepChange, -1, 'There are no tracked changes.')}
          />
          <RibbonButton
            showLabel
            wide
            icon="chevright"
            label="Next Change"
            onClick={() => step(stepChange, 1, 'There are no tracked changes.')}
          />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Compare">
        <RibbonButton
          size="big"
          icon="compare"
          label="Compare Documents"
          tip="Compare an older file with this document"
          onClick={() => open('compare')}
        />
      </RibbonGroup>

      <RibbonGroup title="Protect">
        <RibbonButton
          size="big"
          icon="lock"
          label="Restrict Editing"
          tip={review.restricted ? 'Editing is restricted: click to allow editing' : 'Make the document read-only'}
          active={review.restricted}
          onClick={() => reviewStore.set({ restricted: !review.restricted })}
        />
        <RibbonButton
          size="big"
          icon="shield"
          label="Protect Document"
          tip={review.protectedDoc ? 'Protected: click to unprotect' : 'Lock the document with a password'}
          active={review.protectedDoc}
          onClick={() => open('protect')}
        />
      </RibbonGroup>

      {/* ---------------- dialogs ---------------- */}

      {dialog === 'wordcount' && quill && (
        <WordCountDialog quill={quill} pages={pageCount} onClose={() => setDialog(null)} />
      )}
      {dialog === 'proofing' && quill && <ProofingDialog quill={quill} onClose={() => setDialog(null)} />}
      {dialog === 'thesaurus' && quill && target && (
        <ThesaurusDialog quill={quill} target={target} onClose={() => setDialog(null)} />
      )}
      {dialog === 'translate' && quill && target && (
        <TranslateDialog quill={quill} target={target} onClose={() => setDialog(null)} />
      )}
      {dialog === 'comments' && quill && <CommentsDialog quill={quill} onClose={() => setDialog(null)} />}
      {dialog === 'compare' && quill && <CompareDialog quill={quill} onClose={() => setDialog(null)} />}
      {dialog === 'protect' && <ProtectDialog locked={review.protectedDoc} onClose={() => setDialog(null)} />}

      {dialog === 'newcomment' && target && (
        <FieldDialog
          title="New Comment"
          fields={[{ name: 'text', label: 'Comment', type: 'textarea', value: '' }]}
          validate={({ text }) => (text.trim() ? '' : 'Type your comment first.')}
          submitLabel="Post"
          onSubmit={({ text }) => {
            addComment(quill, target, text.trim(), currentAuthor(getSession()));
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}

      <CommentBubble quill={quill} items={comments.items} />
    </>
  );
}

export default ReviewTab;
