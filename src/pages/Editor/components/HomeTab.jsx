import { useState, useEffect, useRef } from 'react';
import RibbonButton from '../ribbon/RibbonButton';
import RibbonIcon from '../ribbon/RibbonIcon';
import RibbonSelect from '../ribbon/RibbonSelect';
import ColorButton from '../ribbon/ColorButton';
import { RibbonGroup, RibbonRow, RibbonCol } from '../ribbon/RibbonLayout';
import { RibbonGallery, GalleryItem } from '../ribbon/RibbonGallery';
import HighlightMenu from './HighlightMenu';

// Must match the size whitelist registered in Editor.jsx
const FONT_SIZES = ['8pt', '9pt', '10pt', '11pt', '12pt', '14pt', '16pt', '18pt', '20pt', '24pt', '28pt', '36pt'];

const LINE_SPACINGS = [
  ['', 'Default'],
  ['1', '1.0'],
  ['1.15', '1.15'],
  ['1.5', '1.5'],
  ['2', '2.0'],
  ['2.5', '2.5'],
  ['3', '3.0']
];

function HomeTab({ quill, openFindDialog }) {
  // Formats of the selected text, e.g. { bold: true, align: 'center' }
  const [formats, setFormats] = useState({});
  const [fontColor, setFontColor] = useState('#000000');
  const [highlightColor, setHighlightColor] = useState('#ffff00');

  // Format painter and formatting marks
  const [painterOn, setPainterOn] = useState(false);
  const [marksOn, setMarksOn] = useState(false);

  // Highlighter menu position, "High-contrast only", and highlighter mode
  // (mode is null, or { color } where color is false for "No Color")
  const [highlightMenu, setHighlightMenu] = useState(null);
  const [highContrast, setHighContrast] = useState(false);
  const [highlightMode, setHighlightMode] = useState(null);

  const painterRef = useRef(null);        // { formats, from } while the painter is active
  const lastRange = useRef(null);         // last known selection, kept even when focus leaves the editor
  const lastApplied = useRef(null);       // { name, end }: colour just applied to a selection ending at "end"

  // The current selection, or the last one we saw (when a dropdown or popup has the focus)
  const getRange = () => {
    if (!quill) return null;
    const live = quill.getSelection();
    if (live) return live;
    const last = lastRange.current;
    if (!last) return null;
    const max = Math.max(0, quill.getLength() - 1);
    const index = Math.min(last.index, max);
    return { index, length: Math.min(last.length, max - index) };
  };

  // Re-read the formats of the selection (needed after changes that do not fire an event,
  // such as a size or colour chosen with only a cursor and no selected text)
  const refreshFormats = () => {
    const range = getRange();
    if (range) setFormats(quill.getFormat(range.index, range.length));
  };

  // Keep "formats" up to date so buttons can look pressed
  useEffect(() => {
    if (!quill) return;

    const updateFormats = () => {
      const range = quill.getSelection();
      if (range) {
        lastRange.current = range;
        setFormats(quill.getFormat(range));
      }
    };

    updateFormats();
    quill.on('selection-change', updateFormats);
    quill.on('text-change', updateFormats);

    return () => {
      quill.off('selection-change', updateFormats);
      quill.off('text-change', updateFormats);
    };
  }, [quill]);

  // Like Word: text typed right AFTER a colour or highlight you just applied to a selection
  // does not take that colour. Only the very next edit is checked.
  useEffect(() => {
    if (!quill) return;

    const onChange = (delta, oldDelta, source) => {
      const applied = lastApplied.current;
      if (!applied) return;
      lastApplied.current = null;
      if (source !== 'user') return;

      const ops = delta.ops;
      let position = 0;
      let i = 0;

      if (ops[0] && ops[0].retain) {
        position = ops[0].retain;
        i = 1;
      }

      const op = ops[i];
      if (position !== applied.end || !op || typeof op.insert !== 'string') return;
      if (!op.attributes || !(applied.name in op.attributes)) return;

      quill.formatText(position, op.insert.length, applied.name, false, 'silent');
    };

    quill.on('text-change', onChange);
    return () => quill.off('text-change', onChange);
  }, [quill]);

  // This tab is rebuilt when you switch tabs, so read the ¶ state from the editor
  useEffect(() => {
    if (quill) setMarksOn(quill.root.classList.contains('show-marks'));
  }, [quill]);

  // Format painter: the next selection with text receives the copied formatting
  useEffect(() => {
    if (!quill) return;

    const applyPainter = (range) => {
      const painter = painterRef.current;
      if (!painter || !range || range.length === 0) return;
      if (range.index === painter.from.index && range.length === painter.from.length) return;

      quill.removeFormat(range.index, range.length, 'user');
      Object.keys(painter.formats).forEach((name) => {
        quill.formatText(range.index, range.length, name, painter.formats[name], 'user');
      });

      painterRef.current = null;
      setPainterOn(false);
    };

    quill.on('selection-change', applyPainter);
    return () => quill.off('selection-change', applyPainter);
  }, [quill]);

  // ---------- Clipboard ----------

  const copyText = async (removeAfter) => {
    if (!quill) return;
    const range = quill.getSelection();
    if (!range || range.length === 0) return;
    await navigator.clipboard.writeText(quill.getText(range.index, range.length));
    if (removeAfter) quill.deleteText(range.index, range.length);
  };

  const pasteText = async () => {
    if (!quill) return;
    try {
      const text = await navigator.clipboard.readText();
      const range = quill.getSelection(true);
      quill.deleteText(range.index, range.length);
      quill.insertText(range.index, text);
      quill.setSelection(range.index + text.length);
    } catch {
      alert('Allow clipboard access in your browser to use Paste, or press Ctrl + V.');
    }
  };

  const togglePainter = () => {
    if (!quill) return;

    if (painterRef.current) {
      painterRef.current = null;
      setPainterOn(false);
      return;
    }

    const range = quill.getSelection(true);
    painterRef.current = { formats: quill.getFormat(range), from: range };
    setPainterOn(true);
  };

  // ---------- Font ----------

  const toggleFormat = (name) => {
    if (!quill) return;
    quill.format(name, !formats[name]);
  };

  const toggleScript = (value) => {
    if (!quill) return;
    quill.format('script', formats.script === value ? false : value);
  };

  const setFont = (e) => {
    if (!quill) return;
    const range = getRange();
    quill.focus();
    if (range) quill.setSelection(range.index, range.length, 'silent');
    quill.format('font', e.target.value, 'user');
    refreshFormats();
  };

  // A mixed selection gives an array; show the default size then
  const currentSize = typeof formats.size === 'string' ? formats.size : '12pt';

  const setSize = (e) => {
    if (!quill) return;
    const range = getRange();
    quill.focus();
    if (range) quill.setSelection(range.index, range.length, 'silent');
    quill.format('size', e.target.value, 'user');
    refreshFormats();
  };

  // One step up or down the size list, from a given size (no size set = 12pt)
  const stepFrom = (size, step) => {
    let i = FONT_SIZES.indexOf(size || '12pt');
    if (i === -1) i = FONT_SIZES.indexOf('12pt');
    return FONT_SIZES[Math.min(FONT_SIZES.length - 1, Math.max(0, i + step))];
  };

  // A+ / A-: every piece of the selection moves one step from its OWN size
  const stepSize = (step) => {
    if (!quill) return;

    const range = getRange();
    if (!range) return;

    quill.focus();
    quill.setSelection(range.index, range.length, 'silent');

    if (range.length === 0) {
      // Only a cursor: change the size of the text typed next
      const now = quill.getFormat(range.index, 0).size;
      quill.format('size', stepFrom(typeof now === 'string' ? now : '', step), 'user');
    } else {
      let position = range.index;

      quill.getContents(range.index, range.length).ops.forEach((op) => {
        const length = typeof op.insert === 'string' ? op.insert.length : 1;
        const size = op.attributes && op.attributes.size;
        quill.formatText(position, length, 'size', stepFrom(size, step), 'user');
        position += length;
      });

      quill.setSelection(range.index, range.length, 'silent');
    }

    refreshFormats();
  };

  // name is 'color' (font colour) or 'background' (highlight)
  const applyColor = (name, value) => {
    if (!quill) return;

    const range = getRange();

    quill.focus();

    if (range) {
      quill.setSelection(range.index, range.length, 'silent');

      if (range.length > 0) {
        quill.formatText(range.index, range.length, name, value, 'user');
        lastApplied.current = { name, end: range.index + range.length };
      } else {
        quill.format(name, value, 'user');   // colour for the next typed text
      }
    }

    if (name === 'color') setFontColor(value);
    else setHighlightColor(value);

    refreshFormats();
  };

  const clearFormatting = () => {
    if (!quill) return;
    const range = quill.getSelection(true);
    quill.removeFormat(range.index, range.length);
  };

  // Change case: converts piece by piece, so bold/colours stay in place
  const changeCase = (mode) => {
    if (!quill || !mode) return;

    const range = quill.getSelection(true);
    if (!range || range.length === 0) return;

    const convert = (text) => {
      if (mode === 'upper') return text.toUpperCase();
      if (mode === 'lower') return text.toLowerCase();
      if (mode === 'title') {
        return text.toLowerCase().replace(/(^|\s)(\S)/g, (m, space, letter) => space + letter.toUpperCase());
      }
      return text.toLowerCase().replace(/(^\s*|[.!?]\s+)([a-z])/g, (m, start, letter) => start + letter.toUpperCase());
    };

    const ops = quill.getContents(range.index, range.length).ops;
    let position = range.index;

    ops.forEach((op) => {
      if (typeof op.insert !== 'string') {
        position += 1;
        return;
      }

      op.insert.split(/(\n)/).forEach((part) => {
        if (part === '') return;
        if (part === '\n') {
          position += 1;
          return;
        }

        const converted = convert(part);
        if (converted !== part) {
          quill.deleteText(position, part.length, 'user');
          quill.insertText(position, converted, op.attributes || {}, 'user');
        }
        position += converted.length;
      });
    });

    quill.setSelection(range.index, range.length, 'silent');
  };

  // ---------- Highlight ----------

  // With text selected: colour it (or remove with false). With nothing selected:
  // highlighter mode starts, and every piece of text you select afterwards gets the
  // colour, until Stop Highlighting, another click on the button, or Esc.
  // Like Word: after highlighting existing text, the cursor goes to the end of it and the
  // text typed next is NOT highlighted. Only the "background" format is reset at the cursor
  // (not the other formats), and the text that is already highlighted keeps its colour.
  const endHighlight = (end) => {
    quill.focus();
    quill.setSelection(end, 0, 'silent');
    quill.format('background', false);
    lastRange.current = { index: end, length: 0 };
    refreshFormats();
  };

  const applyHighlight = (value) => {
    if (!quill) return;
    const range = getRange();

    if (range && range.length > 0) {
      const end = range.index + range.length;

      quill.focus();
      quill.formatText(range.index, range.length, 'background', value, 'user');
      if (value) lastApplied.current = { name: 'background', end };
      endHighlight(end);
      setHighlightMode((mode) => (mode ? { color: value } : mode));
    } else {
      setHighlightMode({ color: value });
    }

    if (value) setHighlightColor(value);
  };

  // Main part applies the colour, the arrow opens the highlight menu
  const onHighlightClick = (e) => {
    // The right 18px of the button count as the arrow
    const box = e.currentTarget.getBoundingClientRect();
    const onArrow = e.clientX > box.right - 18;

    if (onArrow) {
      if (highlightMenu) {
        setHighlightMenu(null);
        return;
      }
      setHighlightMenu({ left: box.left, top: box.top, bottom: box.bottom });
      return;
    }

    setHighlightMenu(null);
    if (highlightMode) setHighlightMode(null);
    else applyHighlight(highlightColor);
  };

  useEffect(() => {
    if (!quill || !highlightMode) return;

    const onMouseUp = () => {
      setTimeout(() => {
        const range = quill.getSelection();
        if (!range || range.length === 0) return;
        const end = range.index + range.length;
        quill.formatText(range.index, range.length, 'background', highlightMode.color, 'user');
        if (highlightMode.color) lastApplied.current = { name: 'background', end };
        endHighlight(end);
      }, 0);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setHighlightMode(null);
    };

    quill.root.classList.add('wo-highlighting');
    quill.root.addEventListener('mouseup', onMouseUp);
    document.addEventListener('keydown', onKey);

    return () => {
      quill.root.classList.remove('wo-highlighting');
      quill.root.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('keydown', onKey);
    };
  }, [quill, highlightMode]);

  // ---------- Paragraph ----------

  const setAlign = (value) => quill && quill.format('align', value);
  const isAlign = (value) => (formats.align || false) === value;

  const toggleList = (type) => {
    if (!quill) return;
    quill.format('list', formats.list === type ? false : type);
  };

  const changeIndent = (value) => quill && quill.format('indent', value);

  const setLineSpacing = (value) => {
    if (!quill) return;
    quill.format('lineheight', value === '' ? false : value);
  };

  const toggleMarks = () => {
    if (!quill) return;
    const next = !marksOn;
    quill.root.classList.toggle('show-marks', next);
    setMarksOn(next);
  };

  // ---------- Styles ----------

  const applyStyle = (lineFormats) => {
    if (!quill) return;
    const range = quill.getSelection(true);
    quill.formatLine(range.index, range.length, lineFormats);
  };

  // ---------- Editing ----------

  const selectAll = () => quill && quill.setSelection(0, quill.getLength());

  return (
    <>
      {/* CLIPBOARD */}
      <RibbonGroup title="Clipboard">
        <RibbonButton size="big" icon="paste" label="Paste" tip="Paste" onClick={pasteText} />

        <RibbonCol>
          <RibbonButton icon="cut" label="Cut" onClick={() => copyText(true)} />
          <RibbonButton icon="copy" label="Copy" onClick={() => copyText(false)} />
          <RibbonButton
            icon="brush"
            label="Format Painter"
            tip="Format Painter: click, then select the text to format"
            active={painterOn}
            toggle
            onClick={togglePainter}
          />
        </RibbonCol>
      </RibbonGroup>

      {/* FONT */}
      <RibbonGroup title="Font">
        <RibbonCol>
          <RibbonRow>
            <RibbonSelect className="fam" tip="Font" value={formats.font || 'arial'} onChange={setFont}>
              <option value="arial">Arial</option>
              <option value="times-new-roman">Times New Roman</option>
              <option value="georgia">Georgia</option>
              <option value="verdana">Verdana</option>
            </RibbonSelect>

            <RibbonSelect className="siz" tip="Font Size" value={currentSize} onChange={setSize}>
              {FONT_SIZES.map((size) => (
                <option key={size} value={size}>{size.replace('pt', '')}</option>
              ))}
            </RibbonSelect>

            <RibbonButton icon="fontinc" label="Increase Font Size" onClick={() => stepSize(1)} />
            <RibbonButton icon="fontdec" label="Decrease Font Size" onClick={() => stepSize(-1)} />

            <RibbonSelect className="case" tip="Change Case" value="" onChange={(e) => changeCase(e.target.value)}>
              <option value="" disabled hidden>Aa</option>
              <option value="upper">UPPERCASE</option>
              <option value="lower">lowercase</option>
              <option value="title">Capitalize Each Word</option>
              <option value="sentence">Sentence case</option>
            </RibbonSelect>

            <RibbonButton icon="eraser" label="Clear Formatting" onClick={clearFormatting} />
          </RibbonRow>

          <RibbonRow>
            <RibbonButton icon="bold" label="Bold" active={!!formats.bold} toggle onClick={() => toggleFormat('bold')} />
            <RibbonButton icon="italic" label="Italic" active={!!formats.italic} toggle onClick={() => toggleFormat('italic')} />
            <RibbonButton icon="underline" label="Underline" active={!!formats.underline} toggle onClick={() => toggleFormat('underline')} />
            <RibbonButton icon="strike" label="Strikethrough" active={!!formats.strike} toggle onClick={() => toggleFormat('strike')} />
            <RibbonButton icon="sub" label="Subscript" active={formats.script === 'sub'} toggle onClick={() => toggleScript('sub')} />
            <RibbonButton icon="sup" label="Superscript" active={formats.script === 'super'} toggle onClick={() => toggleScript('super')} />
            <RibbonButton icon="sparkles" label="Text Effects" disabled />

            {/* Highlight: main part applies, arrow opens the menu */}
            <button
              type="button"
              className={`wo-btn small wo-colorbtn${highlightMode ? ' on' : ''}${highlightMenu ? ' open' : ''}`}
              data-tip="Text Highlight Color"
              data-menu-toggle="true"
              aria-label="Text Highlight Color"
              aria-haspopup="true"
              aria-pressed={!!highlightMode}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onHighlightClick}
            >
              <RibbonIcon name="highlight" size={16} />
              <span className="wo-cbar" style={{ background: highlightColor }} />
              <RibbonIcon name="chevron" size={10} className="wo-caret" />
            </button>

            <ColorButton
              icon="fontcolor"
              tip="Font Color"
              color={fontColor}
              onPick={(hex) => applyColor('color', hex)}
            />
          </RibbonRow>
        </RibbonCol>
      </RibbonGroup>

      {/* PARAGRAPH */}
      <RibbonGroup title="Paragraph">
        <RibbonCol>
          <RibbonRow>
            <RibbonButton icon="list" label="Bulleted List" active={formats.list === 'bullet'} toggle onClick={() => toggleList('bullet')} />
            <RibbonButton icon="numbered" label="Numbered List" active={formats.list === 'ordered'} toggle onClick={() => toggleList('ordered')} />
            <RibbonButton icon="multilevel" label="Multilevel List" disabled />
            <RibbonButton icon="outdent" label="Decrease Indent" onClick={() => changeIndent('-1')} />
            <RibbonButton icon="indent" label="Increase Indent" onClick={() => changeIndent('+1')} />

            <RibbonButton
              icon="linespacing"
              label="Line Spacing"
              popup={(close) => (
                <>
                  {LINE_SPACINGS.map(([value, name]) => (
                    <button
                      key={name}
                      type="button"
                      className="wo-menu-item"
                      onClick={() => {
                        setLineSpacing(value);
                        close();
                      }}
                    >
                      <span className="wo-menu-check">
                        {(formats.lineheight || '') === value ? '✓' : ''}
                      </span>
                      {name}
                    </button>
                  ))}
                </>
              )}
            />

            <RibbonButton icon="pilcrow" label="Show/Hide ¶" active={marksOn} toggle onClick={toggleMarks} />
          </RibbonRow>

          <RibbonRow>
            <RibbonButton icon="alignleft" label="Align Left" active={isAlign(false)} toggle onClick={() => setAlign(false)} />
            <RibbonButton icon="aligncenter" label="Center" active={isAlign('center')} toggle onClick={() => setAlign('center')} />
            <RibbonButton icon="alignright" label="Align Right" active={isAlign('right')} toggle onClick={() => setAlign('right')} />
            <RibbonButton icon="justify" label="Justify" active={isAlign('justify')} toggle onClick={() => setAlign('justify')} />
            <RibbonButton icon="parspacing" label="Paragraph Spacing" disabled />
            <RibbonButton icon="fill" label="Shading" disabled />
            <RibbonButton icon="grid" label="Borders" disabled />
          </RibbonRow>
        </RibbonCol>
      </RibbonGroup>

      {/* STYLES */}
      <RibbonGroup title="Styles">
        <RibbonGallery columns={4}>
          <GalleryItem
            label="Normal"
            active={!formats.header && formats.lineheight !== '1'}
            onClick={() => applyStyle({ header: false, lineheight: false })}
          />
          <GalleryItem
            label="No Spacing"
            active={!formats.header && formats.lineheight === '1'}
            onClick={() => applyStyle({ header: false, lineheight: '1' })}
          />
          <GalleryItem
            label="Heading 1"
            variant="h1"
            active={formats.header === 1}
            onClick={() => applyStyle({ header: 1 })}
          />
          <GalleryItem
            label="Heading 2"
            variant="h2"
            active={formats.header === 2}
            onClick={() => applyStyle({ header: 2 })}
          />
          <GalleryItem
            label="Heading 3"
            variant="h3"
            active={formats.header === 3}
            onClick={() => applyStyle({ header: 3 })}
          />
          <GalleryItem label="Title" variant="title" disabled />
          <GalleryItem label="Subtitle" variant="subtitle" disabled />
        </RibbonGallery>
      </RibbonGroup>

      {/* EDITING */}
      <RibbonGroup title="Editing">
        <RibbonCol>
          <RibbonButton showLabel wide icon="search" label="Find" tip="Find (Ctrl+F)" onClick={() => openFindDialog && openFindDialog('find')} />
          <RibbonButton showLabel wide icon="replace" label="Replace" tip="Replace (Ctrl+H)" onClick={() => openFindDialog && openFindDialog('replace')} />
          <RibbonButton showLabel wide icon="selectall" label="Select All" onClick={selectAll} />
        </RibbonCol>
      </RibbonGroup>

      {/* TEXT HIGHLIGHT MENU */}
      {highlightMenu && (
        <HighlightMenu
          anchor={highlightMenu}
          current={highlightColor}
          highContrast={highContrast}
          onToggleHighContrast={() => setHighContrast((on) => !on)}
          onPick={(value) => {
            applyHighlight(value);
            setHighlightMenu(null);
          }}
          onStop={() => {
            setHighlightMode(null);
            setHighlightMenu(null);
          }}
          onClose={() => setHighlightMenu(null)}
        />
      )}
    </>
  );
}

export default HomeTab;
