

import { notify } from '../../../utils/notify';
import { insertPictureFile, insertPictureSrc, collectDocumentPictures, IMAGE_TYPES } from '../../../utils/imageUtils';
import { documentStore } from '../../../services/documentStore';
import { useState, useRef, useEffect } from 'react';
import Quill from 'quill';
import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup, RibbonCol } from '../ribbon/RibbonLayout';

// Spreadsheet features
import SpreadsheetInsertDialog from '../../../components/spreadsheet/SpreadsheetInsertDialog';
import manager, { createSheet } from '../../../components/spreadsheet/CellReferenceManager';
import { setupSpreadsheetFeature } from '../../../components/spreadsheet/spreadsheetBlots';

// Additional Insert features
import FieldDialog from '../../../components/insertFeatures/FieldDialog';
import {
  SHAPES,
  ICONS,
  svgFor,
  listBookmarks,
  setupInsertFeatures,
  toEmbedVideoUrl
} from '../../../components/insertFeatures/insertBlots';

// Shared header / footer / page numbers
import { hfUiStore } from '../../../components/pageDesign/pageDesign';
import Modal, { MenuList, MenuItem, MenuSeparator } from '../../../components/tabFeatures/Modal';
import PageNumberMenu from '../../../components/pageDesign/PageNumberMenu';

// CSS
import '../../../components/spreadsheet/spreadsheet.css';
import '../../../components/insertFeatures/insertFeatures.css';


const SYMBOLS = [
  '©', '®', '™', '§', '¶', '†', '‡', '•', '…', '–', '—', '°',
  '±', '×', '÷', '≠', '≈', '≤', '≥', '∞', '√', 'π', 'Ω', 'µ',
  '€', '£', '¥', '¢', '←', '↑', '→', '↓', '↔', '✓', '✗', '★',
  '☆', '♥', '♦', '♣', '♠', 'α', 'β', 'γ', 'δ', 'θ', 'λ', 'Σ',
  '½', '¼', '¾', '²', '³', '«', '»', '“', '”', '‘', '’', '№'
];

const keep = (e) => e.preventDefault();

function normalizeUrl(raw) {
  const url = raw.trim();

  if (!url) return '';
  if (/^(javascript|data|vbscript):/i.test(url)) return null;
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
  if (url.includes('@') && !url.includes('/')) return `mailto:${url}`;

  return `https://${url}`;
}

function InsertTab({ quill }) {
  const fileRef = useRef(null);

  const [linkDialog, setLinkDialog] = useState(null);
  const [busy, setBusy] = useState(false);

  // which new dialog is open: 'spreadsheet' | 'table' | 'bookmark' | 'crossref' |
  // 'smartart' | 'wordart' | 'video' | null
  const [dialog, setDialog] = useState(null);
  const [browse, setBrowse] = useState({ loading: false, items: [], error: '' });

  // Hook the spreadsheet / #reference logic and the extra Insert features into this editor
  useEffect(() => {
    if (!quill) return;
    setupSpreadsheetFeature(quill);
    setupInsertFeatures(quill);
  }, [quill]);

  // Esc closes the link dialog
  useEffect(() => {
    if (!linkDialog) return;

    const onKey = (e) => {
      if (e.key === 'Escape') setLinkDialog(null);
    };

    document.addEventListener('keydown', onKey);

    return () => document.removeEventListener('keydown', onKey);
  }, [linkDialog]);

  // ---------- PAGE BREAK ----------

  const insertPageBreak = () => {
    if (!quill) return;

    const range = quill.getSelection(true);

    if (!range) return;

    // Remove selected text before inserting the page break
    if (range.length > 0) {
      quill.deleteText(range.index, range.length, 'user');
    }

    quill.insertEmbed(range.index, 'pageBreak', true, 'user');

    quill.setSelection(range.index + 1, 0, 'silent');
    quill.focus();
  };

  // ---------- helpers for the new features ----------

  // Insert an embed at the cursor (replacing any selection) and put the caret after it.
  const insertAtCursor = (type, value) => {
    if (!quill) return;

    const range = quill.getSelection(true);

    if (range.length > 0) {
      quill.deleteText(range.index, range.length, 'user');
    }

    quill.insertEmbed(range.index, type, value, 'user');
    quill.setSelection(range.index + 1, 0, 'silent');
    quill.focus();
  };

  // ---------- Spreadsheet ----------

  const insertSpreadsheet = (rows, cols) => {
    setDialog(null);
    if (!quill) return;

    const sheet = createSheet(rows, cols, manager.nextSheetName(quill.root));
    insertAtCursor('spreadsheet', sheet);
  };

  // ---------- Table (Quill table module) ----------

  const insertTable = (rows, cols) => {
    setDialog(null);
    if (!quill) return;

    const table = quill.getModule('table');

    if (!table || typeof table.insertTable !== 'function') {
      notify('Tables are not available because the editor was started without table support.', 'error');
      return;
    }

    quill.focus();
    table.insertTable(rows, cols);
  };

  // Table tools: work on the table that holds the cursor (Quill 2 table module)
  const tableAction = (name) => {
    if (!quill) return;
    const table = quill.getModule('table');
    if (!table || typeof table[name] !== 'function') return;

    quill.focus();
    try {
      table[name]();
    } catch (err) {
      console.error('Table action failed:', name, err);
    }
  };

  const inTable = () => {
    try {
      const table = quill && quill.getModule('table');
      const range = quill && (quill.getSelection() || quill.selection.savedRange);
      if (!table || !range) return false;
      const [t] = table.getTable(range);
      return Boolean(t);
    } catch {
      return false;
    }
  };

  const tableMenu = (close) => {
    const on = inTable();
    const item = (label, name) => (
      <MenuItem disabled={!on} onClick={() => { tableAction(name); close(); }}>{label}</MenuItem>
    );
    return (
      <MenuList>
        {item('Insert Row Above', 'insertRowAbove')}
        {item('Insert Row Below', 'insertRowBelow')}
        {item('Insert Column Left', 'insertColumnLeft')}
        {item('Insert Column Right', 'insertColumnRight')}
        <MenuSeparator />
        {item('Delete Row', 'deleteRow')}
        {item('Delete Column', 'deleteColumn')}
        {item('Delete Table', 'deleteTable')}
        {!on && <div style={{ padding: '6px 10px', fontSize: 12, color: '#5b6275' }}>Click inside a table first.</div>}
      </MenuList>
    );
  };

  // ---------- Pages: Blank Page / Cover Page ----------

  const insertBlankPage = () => {
    if (!quill) return;

    const range = quill.getSelection(true);

    quill.insertEmbed(range.index, 'pageBreak', true, 'user');
    quill.insertText(range.index + 1, '\n', 'user');
    quill.insertEmbed(range.index + 2, 'pageBreak', true, 'user');
    quill.setSelection(range.index + 2, 0, 'silent');
    quill.focus();
  };

  const insertCoverPage = () => {
    if (!quill) return;

    const date = new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const lines = ['Document Title', 'Subtitle', 'Author Name', date];

    quill.insertText(0, lines.join('\n') + '\n', 'user');

    quill.formatLine(0, 1, { header: 1, align: 'center' }, 'user');
    quill.formatLine(lines[0].length + 1, 1, { align: 'center' }, 'user');
    quill.formatLine(lines[0].length + lines[1].length + 2, 1, { align: 'center' }, 'user');
    quill.formatLine(
      lines[0].length + lines[1].length + lines[2].length + 3,
      1,
      { align: 'center' },
      'user'
    );

    const end = lines.join('\n').length + 1;

    quill.insertEmbed(end, 'pageBreak', true, 'user');
    quill.setSelection(0, lines[0].length, 'silent');
    quill.focus();
  };

  // ---------- Shapes / Icons ----------

  const insertArt = (kind) => {
    insertAtCursor('shape', { kind });
  };

  // ---------- Bookmark / Cross-reference ----------

  const insertBookmark = ({ name }) => {
    setDialog(null);
    insertAtCursor('bookmark', { name: name.trim() });
  };

  const insertCrossRef = ({ name }) => {
    setDialog(null);
    insertAtCursor('crossref', { name });
  };

  // ---------- Header / Footer ----------
  // The header and footer are shared by every page (stored once in the page design), so
  // "Header" / "Footer" just opens the in-place editor on page 1.

  const editHeaderFooter = (which) => {
    hfUiStore.set({ editing: which, editPage: 0 });

    const page = document.querySelector('.document-page');
    if (page && page.scrollIntoView && which === 'header') {
      page.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  };

  // ---------- Text Box / WordArt / Drop Cap ----------

  const insertTextBox = () => {
    insertAtCursor('textbox', { text: '', variant: 'box' });

    setTimeout(() => {
      const boxes = quill.root.querySelectorAll('.wo-textbox-box .wo-textbox-body');
      const last = boxes[boxes.length - 1];
      if (last) last.focus();
    }, 0);
  };

  const insertWordArt = ({ text, style }) => {
    setDialog(null);
    insertAtCursor('wordart', { text: text.trim(), style: Number(style) });
  };

  const toggleDropCap = () => {
    if (!quill) return;

    const range = quill.getSelection(true);
    const [line] = quill.getLine(range.index);
    const on = line && line.domNode.classList.contains('wo-dropcap-on');

    quill.formatLine(range.index, 1, 'dropcap', on ? false : 'on', 'user');
  };

  // ---------- SmartArt ----------

  const insertSmartArt = ({ type, items }) => {
    setDialog(null);
    insertAtCursor('smartart', {
      type,
      items: items.split('\n').map((s) => s.trim()).filter(Boolean)
    });
  };

  // ---------- Online video ----------

  const insertVideo = ({ url }) => {
    setDialog(null);

    const embedUrl = toEmbedVideoUrl(url);
    const range = quill.getSelection(true);

    quill.insertEmbed(range.index, 'video', embedUrl, 'user');
    quill.setSelection(range.index + 1, 0, 'silent');
  };

  // ---------- Pictures ----------

  // Option 1: This Device - opens the computer's file picker
  const choosePicture = () => {
    if (!quill) return;

    quill.getSelection(true); // remember where the picture goes
    fileRef.current.click();
  };

  const onPictureChosen = async (e) => {
    const file = e.target.files[0];

    e.target.value = ''; // so choosing the same file again still works

    if (!file || !quill) return; // the picker was cancelled

    setBusy(true);

    try {
      await insertPictureFile(quill, file);
    } catch (err) {
      notify((err && err.message) || 'Could not insert this picture.');
    }

    setBusy(false);
  };

  // Option 2: Browse - pictures already used in the person's WordOra documents
  // (works for guests and signed-in users: it reads through the document store)
  const openBrowse = () => {
    if (!quill) return;

    quill.getSelection(true);
    setBrowse({ loading: true, items: [], error: '' });
    setDialog('browse');

    (async () => {
      try {
        const list = (await documentStore.list()) || [];
        const docs = [];

        // the open document first, then the most recently changed ones
        const open = { title: 'This document', content: quill.root.innerHTML };
        docs.push(open);

        const ordered = list.filter((d) => d && !d.trashed).slice(0, 12);

        for (const meta of ordered) {
          let content = meta.content;
          if (typeof content !== 'string') {
            const full = await documentStore.get(meta.id);
            content = full && full.content;
          }
          docs.push({ title: meta.title, content });
        }

        setBrowse({ loading: false, items: collectDocumentPictures(docs), error: '' });
      } catch (err) {
        setBrowse({
          loading: false,
          items: collectDocumentPictures([{ title: 'This document', content: quill.root.innerHTML }]),
          error: (err && err.message) || 'Could not read your other documents.'
        });
      }
    })();
  };

  const insertBrowsed = (item) => {
    if (!quill) return;

    setDialog(null);

    try {
      insertPictureSrc(quill, item.src, item.width || 320);
    } catch {
      notify('Could not insert this picture.');
    }
  };

  // ---------- Link ----------

  const openLinkDialog = () => {
    if (!quill) return;

    const range = quill.getSelection(true);

    let { index, length } = range;

    const format = quill.getFormat(index, length);
    const url = typeof format.link === 'string' ? format.link : '';

    let text = length > 0 ? quill.getText(index, length) : '';

    if (url && length === 0) {
      try {
        const LinkBlot = Quill.import('formats/link');
        const [blot, offset] = quill.scroll.descendant(LinkBlot, index);

        if (blot) {
          index -= offset;
          length = blot.length();
          text = quill.getText(index, length);
        }
      } catch {
        // If the link cannot be found, ask for the text again.
      }
    }

    setLinkDialog({
      index,
      length,
      text,
      url,
      existing: !!url,
      error: ''
    });
  };

  const applyLink = () => {
    if (!linkDialog) return;

    const url = normalizeUrl(linkDialog.url);

    if (url === '' || url === null) {
      setLinkDialog({
        ...linkDialog,
        error: url === null
          ? 'This kind of address is not allowed.'
          : 'Type an address first.'
      });

      return;
    }

    const { index, length } = linkDialog;

    if (length > 0) {
      quill.formatText(index, length, 'link', url, 'user');
      quill.setSelection(index + length, 0);
    } else {
      const text = linkDialog.text.trim() || linkDialog.url.trim();

      quill.insertText(index, text, 'link', url, 'user');

      quill.insertText(
        index + text.length,
        ' ',
        'link',
        false,
        'user'
      );

      quill.setSelection(index + text.length + 1, 0);
    }

    setLinkDialog(null);
  };

  const removeLink = () => {
    quill.formatText(
      linkDialog.index,
      linkDialog.length,
      'link',
      false,
      'user'
    );

    setLinkDialog(null);
  };

  // ---------- Date & Time ----------

  const insertDate = () => {
    if (!quill) return;

    const text = new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const range = quill.getSelection(true);

    quill.deleteText(range.index, range.length, 'user');
    quill.insertText(range.index, text, 'user');
    quill.setSelection(range.index + text.length, 0);
  };

  // ---------- Symbol ----------

  const insertSymbol = (symbol) => {
    if (!quill) return;

    const range = quill.getSelection(true);

    quill.deleteText(range.index, range.length, 'user');
    quill.insertText(range.index, symbol, 'user');
    quill.setSelection(range.index + symbol.length, 0);
  };

  return (
    <>
      {/* PAGES */}
      <RibbonGroup title="Pages">
        <RibbonButton
          size="big"
          icon="cover"
          label="Cover Page"
          tip="Add a title page at the start"
          onClick={insertCoverPage}
        />

        <RibbonButton
          size="big"
          icon="file"
          label="Blank Page"
          tip="Insert a blank page"
          onClick={insertBlankPage}
        />

        <RibbonButton
          size="big"
          icon="pagebreak"
          label="Page Break"
          tip="Start content on a new page"
          onClick={insertPageBreak}
        />
      </RibbonGroup>

      {/* TABLES */}
      <RibbonGroup title="Tables">
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="table"
            label="Table"
            tip="Insert Table"
            onClick={() => {
              if (quill) quill.getSelection(true);
              setDialog('table');
            }}
          />

          <RibbonButton
            showLabel
            wide
            icon="table"
            label="Table Tools"
            tip="Add or delete rows and columns of the table at the cursor"
            popup={tableMenu}
          />

          <RibbonButton
            showLabel
            wide
            icon="table"
            label="Spreadsheet"
            tip="Insert an Excel-like spreadsheet"
            onClick={() => {
              if (quill) quill.getSelection(true);
              setDialog('spreadsheet');
            }}
          />
        </RibbonCol>
      </RibbonGroup>

      {/* ILLUSTRATIONS */}
      <RibbonGroup title="Illustrations">
        <RibbonButton
          size="big"
          icon="image"
          label={busy ? 'Working...' : 'Pictures'}
          tip="Insert a picture"
          loading={busy}
          popup={(close) => (
            <MenuList>
              <MenuItem hint="PNG, JPG, GIF, WebP" onClick={() => { close(); choosePicture(); }}>
                This Device…
              </MenuItem>
              <MenuItem hint="From your documents" onClick={() => { close(); openBrowse(); }}>
                Browse…
              </MenuItem>
            </MenuList>
          )}
        />

        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="shapes"
            label="Shapes"
            tip="Insert a shape"
            popup={(close) => (
              <div className="wo-shape-grid">
                {Object.keys(SHAPES).map((name) => {
                  const art = svgFor('shape:' + name);

                  return (
                    <button
                      key={name}
                      type="button"
                      className="wo-shape-cell"
                      title={name}
                      onMouseDown={keep}
                      onClick={() => {
                        insertArt('shape:' + name);
                        close();
                      }}
                    >
                      <svg viewBox={art.viewBox} dangerouslySetInnerHTML={{ __html: art.body }} />
                    </button>
                  );
                })}
              </div>
            )}
          />

          <RibbonButton
            showLabel
            wide
            icon="smile"
            label="Icons"
            tip="Insert an icon"
            popup={(close) => (
              <div className="wo-shape-grid">
                {Object.keys(ICONS).map((name) => {
                  const art = svgFor('icon:' + name);

                  return (
                    <button
                      key={name}
                      type="button"
                      className="wo-shape-cell"
                      title={name}
                      onMouseDown={keep}
                      onClick={() => {
                        insertArt('icon:' + name);
                        close();
                      }}
                    >
                      <svg viewBox={art.viewBox} dangerouslySetInnerHTML={{ __html: art.body }} />
                    </button>
                  );
                })}
              </div>
            )}
          />

          <RibbonButton
            showLabel
            wide
            icon="smartart"
            label="SmartArt"
            tip="Insert a process, cycle or list graphic"
            onClick={() => {
              if (quill) quill.getSelection(true);
              setDialog('smartart');
            }}
          />
        </RibbonCol>
      </RibbonGroup>

      {/* LINKS */}
      <RibbonGroup title="Links">
        <RibbonButton
          size="big"
          icon="link"
          label="Hyperlink"
          tip="Insert or edit a link"
          onClick={openLinkDialog}
        />

        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="bookmark"
            label="Bookmark"
            tip="Mark a place in the document"
            onClick={() => {
              if (quill) quill.getSelection(true);
              setDialog('bookmark');
            }}
          />

          <RibbonButton
            showLabel
            wide
            icon="crossref"
            label="Cross-reference"
            tip="Link to a bookmark"
            onClick={() => {
              if (!quill) return;
              quill.getSelection(true);

              if (!listBookmarks(quill).length) {
                notify('There are no bookmarks yet. Insert a bookmark first.');
                return;
              }

              setDialog('crossref');
            }}
          />
        </RibbonCol>
      </RibbonGroup>

      {/* HEADER & FOOTER */}
      <RibbonGroup title="Header & Footer">
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="header"
            label="Header"
            tip="Add or edit the header"
            onClick={() => editHeaderFooter('header')}
          />
          <RibbonButton
            showLabel
            wide
            icon="footer"
            label="Footer"
            tip="Add or edit the footer"
            onClick={() => editHeaderFooter('footer')}
          />
          <RibbonButton
            showLabel
            wide
            icon="pageno"
            label="Page Number"
            tip="Page numbers on every page"
            popup={(close) => <PageNumberMenu close={close} />}
          />
        </RibbonCol>
      </RibbonGroup>

      {/* TEXT */}
      <RibbonGroup title="Text">
        <RibbonButton
          size="big"
          icon="textbox"
          label="Text Box"
          tip="Insert a text box"
          onClick={insertTextBox}
        />

        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="wordart"
            label="WordArt"
            tip="Insert decorative text"
            onClick={() => {
              if (quill) quill.getSelection(true);
              setDialog('wordart');
            }}
          />
          <RibbonButton
            showLabel
            wide
            icon="dropcap"
            label="Drop Cap"
            tip="Turn the first letter of this paragraph into a drop cap"
            onClick={toggleDropCap}
          />
        </RibbonCol>

        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="datetime"
            label="Date & Time"
            tip="Insert today's date"
            onClick={insertDate}
          />

          <RibbonButton
            showLabel
            wide
            icon="symbol"
            label="Symbol"
            tip="Insert a symbol"
            popup={(close) => (
              <div className="wo-symbol-grid">
                {SYMBOLS.map((symbol) => (
                  <button
                    key={symbol}
                    type="button"
                    className="wo-symbol-cell"
                    title={symbol}
                    onMouseDown={keep}
                    onClick={() => {
                      insertSymbol(symbol);
                      close();
                    }}
                  >
                    {symbol}
                  </button>
                ))}
              </div>
            )}
          />
        </RibbonCol>
      </RibbonGroup>

      {/* MEDIA */}
      <RibbonGroup title="Media">
        <RibbonButton
          size="big"
          icon="video"
          label="Online Video"
          tip="Insert a YouTube or Vimeo video"
          onClick={() => {
            if (quill) quill.getSelection(true);
            setDialog('video');
          }}
        />
      </RibbonGroup>

      {/* Hidden file picker for Pictures */}
      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_TYPES.join(',') + ',.png,.jpg,.jpeg,.gif,.webp'}
        className="hidden-file"
        style={{ display: 'none' }}
        onChange={onPictureChosen}
      />

      {/* New dialogs */}
      {dialog === 'spreadsheet' && (
        <SpreadsheetInsertDialog
          onInsert={insertSpreadsheet}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'browse' && (
        <Modal
          title="Browse Pictures"
          width={560}
          onClose={() => setDialog(null)}
          buttons={
            <>
              <button type="button" onClick={() => { setDialog(null); choosePicture(); }}>
                This Device…
              </button>
              <button type="button" className="dialog-primary" onClick={() => setDialog(null)}>
                Close
              </button>
            </>
          }
        >
          {browse.loading ? (
            <p style={{ margin: 0, fontSize: 13, color: '#5b6275' }}>Looking through your documents…</p>
          ) : (
            <>
              {browse.error && (
                <p style={{ margin: '0 0 10px', fontSize: 12, color: '#b00020' }}>{browse.error}</p>
              )}
              {browse.items.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: '#5b6275' }}>
                  No pictures were found in your WordOra documents yet. Insert one with
                  &ldquo;This Device&rdquo; and it will appear here for reuse.
                </p>
              ) : (
                <>
                  <p style={{ margin: '0 0 10px', fontSize: 12, color: '#5b6275' }}>
                    Pictures from your documents. Click one to insert it.
                  </p>
                  <div className="wo-browse-grid">
                    {browse.items.map((item, i) => (
                      <button
                        key={i}
                        type="button"
                        className="wo-browse-item"
                        title={`From \u201c${item.doc}\u201d`}
                        onClick={() => insertBrowsed(item)}
                      >
                        <img src={item.src} alt="" />
                        <span>{item.doc}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </Modal>
      )}

      {dialog === 'table' && (
        <SpreadsheetInsertDialog
          title="Insert Table"
          maxRows={50}
          maxCols={20}
          defaultRows={3}
          defaultCols={3}
          onInsert={insertTable}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'bookmark' && (
        <FieldDialog
          title="Insert Bookmark"
          fields={[{ name: 'name', label: 'Bookmark name', placeholder: 'e.g. Introduction' }]}
          validate={({ name }) => {
            if (!name.trim()) return 'Type a name first.';
            if (listBookmarks(quill).includes(name.trim())) return 'A bookmark with this name already exists.';
            return '';
          }}
          onSubmit={insertBookmark}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'crossref' && (
        <FieldDialog
          title="Cross-reference"
          fields={[
            {
              name: 'name',
              label: 'Bookmark',
              type: 'select',
              options: listBookmarks(quill).map((n) => ({ value: n, label: n }))
            }
          ]}
          submitLabel="Insert"
          onSubmit={insertCrossRef}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'smartart' && (
        <FieldDialog
          title="Insert SmartArt"
          fields={[
            {
              name: 'type',
              label: 'Layout',
              type: 'select',
              options: [
                { value: 'process', label: 'Process (boxes with arrows)' },
                { value: 'cycle', label: 'Cycle' },
                { value: 'list', label: 'Vertical list' }
              ]
            },
            {
              name: 'items',
              label: 'Items (one per line)',
              type: 'textarea',
              value: 'Plan\nBuild\nTest\nRelease'
            }
          ]}
          validate={({ items }) =>
            items.split('\n').some((s) => s.trim()) ? '' : 'Add at least one item.'
          }
          submitLabel="Insert"
          onSubmit={insertSmartArt}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'wordart' && (
        <FieldDialog
          title="Insert WordArt"
          fields={[
            { name: 'text', label: 'Text', placeholder: 'Your text here' },
            {
              name: 'style',
              label: 'Style',
              type: 'select',
              options: [
                { value: '1', label: 'Blue shadow' },
                { value: '2', label: 'Sunset gradient' },
                { value: '3', label: 'Green outline' },
                { value: '4', label: 'Purple italic' }
              ]
            }
          ]}
          validate={({ text }) => (text.trim() ? '' : 'Type some text first.')}
          submitLabel="Insert"
          onSubmit={insertWordArt}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog === 'video' && (
        <FieldDialog
          title="Insert Online Video"
          fields={[{ name: 'url', label: 'YouTube or Vimeo address', placeholder: 'https://www.youtube.com/watch?v=...' }]}
          validate={({ url }) =>
            toEmbedVideoUrl(url) ? '' : 'Only YouTube and Vimeo links are supported.'
          }
          submitLabel="Insert"
          onSubmit={insertVideo}
          onClose={() => setDialog(null)}
        />
      )}

      {/* Link dialog */}
      {linkDialog && (
        <div className="dialog-overlay">
          <form
            className="dialog"
            role="dialog"
            aria-modal="true"
            onSubmit={(e) => {
              e.preventDefault();
              applyLink();
            }}
          >
            <h3>
              {linkDialog.existing ? 'Edit Link' : 'Insert Link'}
            </h3>

            {linkDialog.length === 0 && (
              <label className="link-field">
                <span>Text to display</span>

                <input
                  type="text"
                  value={linkDialog.text}
                  onChange={(e) =>
                    setLinkDialog({
                      ...linkDialog,
                      text: e.target.value
                    })
                  }
                />
              </label>
            )}

            <label className="link-field">
              <span>Address</span>

              <input
                type="text"
                autoFocus
                placeholder="www.example.com"
                value={linkDialog.url}
                onChange={(e) =>
                  setLinkDialog({
                    ...linkDialog,
                    url: e.target.value,
                    error: ''
                  })
                }
              />
            </label>

            <div className="link-error">
              {linkDialog.error}
            </div>

            <div className="dialog-buttons">
              {linkDialog.existing && linkDialog.length > 0 && (
                <button
                  type="button"
                  className="link-remove"
                  onClick={removeLink}
                >
                  Remove Link
                </button>
              )}

              <button type="submit" className="dialog-primary">
                OK
              </button>

              <button
                type="button"
                onClick={() => setLinkDialog(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export default InsertTab;
