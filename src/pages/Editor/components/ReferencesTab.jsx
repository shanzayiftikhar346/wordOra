import { notify } from '../../../utils/notify';
import { useState } from 'react';
import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup, RibbonCol } from '../ribbon/RibbonLayout';

import FieldDialog from '../../../components/insertFeatures/FieldDialog';
import Modal, { MenuList, MenuItem, MenuSeparator } from '../../../components/tabFeatures/Modal';
import { useStore } from '../../../components/tabFeatures/featureStore';
import { openExternal } from '../../../components/tabFeatures/editorUtils';
import {
  insertToc,
  refreshToc,
  insertNote,
  nextNote,
  sourcesStore,
  SOURCE_TYPES,
  citationText,
  bibliographyEntry,
  addSource,
  removeSource,
  insertBibliography,
  CAPTION_LABELS,
  listCaptions,
  insertCaption,
  insertTableOfFigures,
  insertCrossReference,
  searchResearchSources
} from '../../../components/tabFeatures/referenceFeatures';

import '../../../components/tabFeatures/tabFeatures.css';

const EMPTY_SOURCE = { type: 'Book', author: '', title: '', year: '', publisher: '', url: '' };

/* ---------- Manage Sources (list + add form) ---------- */
function SourcesDialog({ onClose, onAdded }) {
  const { items } = useStore(sourcesStore);
  const [form, setForm] = useState(EMPTY_SOURCE);
  const [error, setError] = useState('');

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setError(''); };

  const add = (e) => {
    e.preventDefault();
    if (!form.author.trim() && !form.title.trim()) {
      setError('Type an author or a title.');
      return;
    }
    const item = addSource(form);
    setForm(EMPTY_SOURCE);
    if (onAdded) onAdded(item);
  };

  return (
    <Modal title="Manage Sources" width={620} onClose={onClose}>
      <div className="wo-source-list">
        {items.length === 0 && <div className="wo-empty">No sources yet. Add one below.</div>}
        {items.map((s) => (
          <div key={s.id} className="wo-source-row">
            <div>
              <strong>{citationText(s)}</strong>
              <div className="wo-source-entry">{bibliographyEntry(s)}</div>
            </div>
            <button type="button" className="wo-link-btn" onClick={() => removeSource(s.id)}>
              Delete
            </button>
          </div>
        ))}
      </div>

      <form className="wo-source-form" onSubmit={add}>
        <div className="wo-form-title">Add a new source</div>
        <div className="wo-form-grid">
          <label className="link-field">
            <span>Type</span>
            <select value={form.type} onChange={set('type')}>
              {SOURCE_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="link-field">
            <span>Year</span>
            <input value={form.year} onChange={set('year')} placeholder="2024" />
          </label>
          <label className="link-field">
            <span>Author</span>
            <input value={form.author} onChange={set('author')} placeholder="Last, First" />
          </label>
          <label className="link-field">
            <span>Title</span>
            <input value={form.title} onChange={set('title')} />
          </label>
          <label className="link-field">
            <span>Publisher</span>
            <input value={form.publisher} onChange={set('publisher')} />
          </label>
          <label className="link-field">
            <span>URL</span>
            <input value={form.url} onChange={set('url')} placeholder="https://" />
          </label>
        </div>
        <div className="link-error">{error}</div>
        <button type="submit" className="wo-small-primary">Add Source</button>
      </form>
    </Modal>
  );
}

/* ---------- Researcher ---------- */
function ResearcherDialog({ initialQuery, onClose, onInsert }) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy(true);
    try {
      setResults(await searchResearchSources(query.trim()));
    } catch {
      setResults([]);
    }
    setBusy(false);
  };

  return (
    <Modal title="Researcher" width={560} onClose={onClose}>
      <form className="wo-research-form" onSubmit={run}>
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for a topic"
        />
        <button type="submit" className="wo-small-primary" disabled={busy}>
          {busy ? 'Searching…' : 'Search'}
        </button>
      </form>

      <div className="wo-research-actions">
        <button
          type="button"
          className="wo-link-btn"
          disabled={!query.trim()}
          onClick={() => openExternal('https://www.google.com/search?q=' + encodeURIComponent(query))}
        >
          Search the web
        </button>
        <button
          type="button"
          className="wo-link-btn"
          disabled={!query.trim()}
          onClick={() => openExternal('https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(query))}
        >
          Search Wikipedia
        </button>
      </div>

      <div className="wo-research-results">
        {results === null && <div className="wo-empty">Type a topic and press Search.</div>}
        {results && results.length === 0 && (
          <div className="wo-empty">
            No in-app results: the research service is not connected yet. Use the web search links above.
          </div>
        )}
        {results && results.map((r, i) => (
          <div key={i} className="wo-source-row">
            <div>
              <strong>{r.title}</strong>
              <div className="wo-source-entry">{r.snippet}</div>
            </div>
            <button type="button" className="wo-link-btn" onClick={() => onInsert(r)}>Cite</button>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function ReferencesTab({ quill, pageOf = () => 1 }) {
  const [dialog, setDialog] = useState(null);
  const { items: sources } = useStore(sourcesStore);

  const hold = () => { if (quill) quill.getSelection(true); };

  const needHeadings = () =>
    notify('There are no headings to list. Apply Heading 1 or Heading 2 to your titles first.');

  const makeToc = (levels, pages) => {
    if (!quill) return;
    if (insertToc(quill, { levels, pages }, pageOf) === 'noheadings') needHeadings();
  };

  const insertCitation = (s) => {
    if (!quill) return;
    const r = quill.getSelection(true);
    const text = citationText(s);
    if (r.length > 0) quill.deleteText(r.index, r.length, 'user');
    quill.insertText(r.index, text, 'user');
    quill.setSelection(r.index + text.length, 0);
    quill.focus();
  };

  const captionOptions = (label) =>
    listCaptions(quill, label).map((c, i) => ({ value: String(i), label: c.text }));

  return (
    <>
      <RibbonGroup title="Table of Contents">
        <RibbonButton
          size="big"
          icon="toc"
          label="Table of Contents"
          tip="Insert a table of contents built from your headings"
          popup={(close) => (
            <MenuList>
              <MenuItem onClick={() => { makeToc(3, true); close(); }}>Automatic Table (levels 1–3)</MenuItem>
              <MenuItem onClick={() => { makeToc(2, true); close(); }}>Automatic Table (levels 1–2)</MenuItem>
              <MenuItem onClick={() => { makeToc(3, false); close(); }}>Without page numbers</MenuItem>
            </MenuList>
          )}
        />
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="toc"
            label="Custom Table of Contents"
            tip="Choose the heading levels and page numbers"
            onClick={() => { hold(); setDialog('toc'); }}
          />
          <RibbonButton
            showLabel
            wide
            icon="refresh"
            label="Update Table"
            tip="Refresh the table of contents"
            onClick={() => {
              if (!quill) return;
              if (!refreshToc(quill, pageOf)) notify('There is no table of contents yet. Insert one first.');
            }}
          />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Footnotes">
        <RibbonButton
          size="big"
          icon="footnote"
          label="Insert Footnote"
          tip="Add a numbered note for the current position"
          onClick={() => { hold(); setDialog('footnote'); }}
        />
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="footnote"
            label="Insert Endnote"
            tip="Add a note that is listed at the end of the document"
            onClick={() => { hold(); setDialog('endnote'); }}
          />
          <RibbonButton
            showLabel
            wide
            icon="nextnote"
            label="Next Footnote"
            tip="Jump to the next footnote"
            onClick={() => {
              if (quill && !nextNote(quill, 'f')) notify('There are no footnotes in this document.');
            }}
          />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Research">
        <RibbonButton
          size="big"
          icon="search"
          label="Researcher"
          tip="Look up a topic"
          onClick={() => { hold(); setDialog('research'); }}
        />
      </RibbonGroup>

      <RibbonGroup title="Citations & Bibliography">
        <RibbonButton
          size="big"
          icon="quote"
          label="Insert Citation"
          tip="Cite one of your sources"
          popup={(close) => (
            <MenuList>
              {sources.length === 0 && <div className="wo-empty">No sources yet.</div>}
              {sources.map((s) => (
                <MenuItem key={s.id} hint={s.title} onClick={() => { insertCitation(s); close(); }}>
                  {citationText(s)}
                </MenuItem>
              ))}
              <MenuSeparator />
              <MenuItem onClick={() => { hold(); close(); setDialog('addsource'); }}>Add New Source…</MenuItem>
            </MenuList>
          )}
        />
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="book"
            label="Manage Sources"
            tip="Add or remove sources"
            onClick={() => setDialog('sources')}
          />
          <RibbonButton
            showLabel
            wide
            icon="biblio"
            label="Bibliography"
            tip="Insert a list of your sources"
            popup={(close) => (
              <MenuList>
                {['Bibliography', 'References', 'Works Cited'].map((h) => (
                  <MenuItem
                    key={h}
                    onClick={() => {
                      if (quill && !insertBibliography(quill, h)) {
                        notify('There are no sources yet. Use Manage Sources to add some.');
                      }
                      close();
                    }}
                  >
                    {h}
                  </MenuItem>
                ))}
              </MenuList>
            )}
          />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Captions">
        <RibbonButton
          size="big"
          icon="caption"
          label="Insert Caption"
          tip="Add a numbered caption below the current paragraph"
          onClick={() => { hold(); setDialog('caption'); }}
        />
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="table"
            label="Table of Figures"
            tip="List the captions of one kind"
            onClick={() => { hold(); setDialog('tof'); }}
          />
          <RibbonButton
            showLabel
            wide
            icon="crossref"
            label="Cross-reference"
            tip="Refer to a caption"
            onClick={() => {
              if (!quill) return;
              hold();
              if (!listCaptions(quill).length) {
                notify('There are no captions yet. Insert a caption first.');
                return;
              }
              setDialog('xref');
            }}
          />
        </RibbonCol>
      </RibbonGroup>

      {/* ---------------- dialogs ---------------- */}

      {dialog === 'toc' && (
        <FieldDialog
          title="Custom Table of Contents"
          fields={[
            {
              name: 'levels',
              label: 'Heading levels to show',
              type: 'select',
              options: [
                { value: '1', label: 'Heading 1 only' },
                { value: '2', label: 'Headings 1–2' },
                { value: '3', label: 'Headings 1–3' },
                { value: '6', label: 'All headings' }
              ]
            },
            {
              name: 'pages',
              label: 'Page numbers',
              type: 'select',
              options: [{ value: 'yes', label: 'Show page numbers' }, { value: 'no', label: 'Hide page numbers' }]
            }
          ]}
          submitLabel="OK"
          onSubmit={({ levels, pages }) => {
            setDialog(null);
            makeToc(Number(levels), pages !== 'no');
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {(dialog === 'footnote' || dialog === 'endnote') && (
        <FieldDialog
          title={dialog === 'footnote' ? 'Insert Footnote' : 'Insert Endnote'}
          fields={[{ name: 'text', label: 'Note text', type: 'textarea', value: '' }]}
          validate={({ text }) => (text.trim() ? '' : 'Type the note text first.')}
          submitLabel="Insert"
          onSubmit={({ text }) => {
            const kind = dialog === 'footnote' ? 'f' : 'e';
            setDialog(null);
            if (quill) insertNote(quill, kind, text.trim().replace(/\s*\n\s*/g, ' '));
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'research' && (
        <ResearcherDialog
          initialQuery={quill && quill.getSelection() ? quill.getText(quill.getSelection().index, quill.getSelection().length).trim() : ''}
          onClose={() => setDialog(null)}
          onInsert={(r) => {
            const s = addSource({ title: r.title, url: r.url || '', author: r.source || '' });
            insertCitation(s);
            setDialog(null);
          }}
        />
      )}

      {dialog === 'sources' && <SourcesDialog onClose={() => setDialog(null)} />}

      {dialog === 'addsource' && (
        <FieldDialog
          title="Add New Source"
          fields={[
            { name: 'author', label: 'Author (Last, First)', placeholder: 'Smith, Jane' },
            { name: 'title', label: 'Title', placeholder: 'Title of the work' },
            { name: 'year', label: 'Year', placeholder: '2024' },
            { name: 'publisher', label: 'Publisher', placeholder: '' },
            { name: 'url', label: 'URL (optional)', placeholder: 'https://' }
          ]}
          validate={({ author, title }) => (author.trim() || title.trim() ? '' : 'Type an author or a title.')}
          submitLabel="Add and Cite"
          onSubmit={(v) => {
            setDialog(null);
            insertCitation(addSource(v));
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'caption' && (
        <FieldDialog
          title="Insert Caption"
          fields={[
            {
              name: 'label',
              label: 'Label',
              type: 'select',
              options: CAPTION_LABELS.map((l) => ({ value: l, label: l }))
            },
            { name: 'title', label: 'Caption text', placeholder: 'e.g. Sales by region' }
          ]}
          submitLabel="Insert"
          onSubmit={({ label, title }) => {
            setDialog(null);
            if (quill) insertCaption(quill, label, title.trim());
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'tof' && (
        <FieldDialog
          title="Table of Figures"
          fields={[
            {
              name: 'label',
              label: 'Caption label',
              type: 'select',
              options: CAPTION_LABELS.map((l) => ({ value: l, label: l }))
            }
          ]}
          submitLabel="Insert"
          onSubmit={({ label }) => {
            setDialog(null);
            if (quill && !insertTableOfFigures(quill, label, pageOf)) {
              notify(`There are no "${label}" captions in this document.`);
            }
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'xref' && (
        <FieldDialog
          title="Cross-reference"
          fields={[
            { name: 'which', label: 'Caption', type: 'select', options: captionOptions() },
            {
              name: 'what',
              label: 'Insert',
              type: 'select',
              options: [
                { value: 'full', label: 'Entire caption' },
                { value: 'label', label: 'Label and number only' },
                { value: 'page', label: 'Page number' }
              ]
            }
          ]}
          submitLabel="Insert"
          onSubmit={({ which, what }) => {
            setDialog(null);
            const caption = listCaptions(quill)[Number(which)];
            if (caption) insertCrossReference(quill, caption, what, pageOf);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

export default ReferencesTab;
