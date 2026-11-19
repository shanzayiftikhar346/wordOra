
import { useState, useRef, useEffect } from 'react';
import Quill from 'quill';
import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup, RibbonCol } from '../ribbon/RibbonLayout';

const MAX_IMAGE_WIDTH = 600;
const MAX_IMAGE_CHARS = 900000;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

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

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the picture.'));
    };

    img.src = objectUrl;
  });
}

async function compressImage(file) {
  const img = await loadImage(file);
  const isPng = file.type === 'image/png';

  let width = Math.min(img.naturalWidth, MAX_IMAGE_WIDTH);
  let dataUrl = '';

  for (let attempt = 0; attempt < 6; attempt++) {
    const height = Math.max(
      1,
      Math.round((img.naturalHeight * width) / img.naturalWidth)
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');

    const asPng = isPng && attempt < 2;

    if (!asPng) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }

    ctx.drawImage(img, 0, 0, width, height);

    dataUrl = canvas.toDataURL(
      asPng ? 'image/png' : 'image/jpeg',
      0.8
    );

    if (dataUrl.length <= MAX_IMAGE_CHARS || width <= 200) break;

    width = Math.round(width * 0.8);
  }

  return dataUrl;
}

function InsertTab({ quill }) {
  const fileRef = useRef(null);

  const [linkDialog, setLinkDialog] = useState(null);
  const [busy, setBusy] = useState(false);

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

  // ---------- Pictures ----------

  const choosePicture = () => {
    if (!quill) return;

    quill.getSelection(true);
    fileRef.current.click();
  };

  const onPictureChosen = async (e) => {
    const file = e.target.files[0];

    e.target.value = '';

    if (!file || !quill) return;

    if (!file.type.startsWith('image/')) {
      window.alert('Please choose a picture file (PNG, JPG, GIF or WebP).');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      window.alert('This picture is larger than 10 MB. Please choose a smaller one.');
      return;
    }

    setBusy(true);

    try {
      const dataUrl = await compressImage(file);
      const range = quill.getSelection(true);

      if (range.length > 0) {
        quill.deleteText(range.index, range.length, 'user');
      }

      quill.insertEmbed(range.index, 'image', dataUrl, 'user');
      quill.setSelection(range.index + 1, 0);
    } catch {
      window.alert('Could not insert this picture.');
    }

    setBusy(false);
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
          disabled
        />

        <RibbonButton
          size="big"
          icon="file"
          label="Blank Page"
          disabled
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
        <RibbonButton
          size="big"
          icon="table"
          label="Table"
          tip="Insert Table"
          disabled
        />
      </RibbonGroup>

      {/* ILLUSTRATIONS */}
      <RibbonGroup title="Illustrations">
        <RibbonButton
          size="big"
          icon="image"
          label={busy ? 'Working...' : 'Pictures'}
          tip="Insert a picture"
          loading={busy}
          onClick={choosePicture}
        />

        <RibbonCol>
          <RibbonButton showLabel wide icon="shapes" label="Shapes" disabled />
          <RibbonButton showLabel wide icon="smile" label="Icons" disabled />
          <RibbonButton showLabel wide icon="smartart" label="SmartArt" disabled />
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
          <RibbonButton showLabel wide icon="bookmark" label="Bookmark" disabled />
          <RibbonButton showLabel wide icon="crossref" label="Cross-reference" disabled />
        </RibbonCol>
      </RibbonGroup>

      {/* HEADER & FOOTER */}
      <RibbonGroup title="Header & Footer">
        <RibbonCol>
          <RibbonButton showLabel wide icon="header" label="Header" disabled />
          <RibbonButton showLabel wide icon="footer" label="Footer" disabled />
          <RibbonButton showLabel wide icon="pageno" label="Page Number" disabled />
        </RibbonCol>
      </RibbonGroup>

      {/* TEXT */}
      <RibbonGroup title="Text">
        <RibbonButton
          size="big"
          icon="textbox"
          label="Text Box"
          disabled
        />

        <RibbonCol>
          <RibbonButton showLabel wide icon="wordart" label="WordArt" disabled />
          <RibbonButton showLabel wide icon="dropcap" label="Drop Cap" disabled />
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
          disabled
        />
      </RibbonGroup>

      {/* Hidden file picker for Pictures */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden-file"
        style={{ display: 'none' }}
        onChange={onPictureChosen}
      />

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
