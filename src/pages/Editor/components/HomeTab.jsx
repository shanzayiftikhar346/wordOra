import { useState, useEffect, useRef } from 'react';
import {
  ClipboardPaste, Scissors, Copy, Paintbrush,
  Bold, Italic, Underline, Strikethrough, Subscript, Superscript,
  Highlighter, Baseline, RemoveFormatting,
  List, ListOrdered, IndentDecrease, IndentIncrease,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  ArrowUpDown, Pilcrow,
  Search, Replace as ReplaceIcon, TextSelect, X
} from 'lucide-react';

// Must match the size whitelist registered in Editor.jsx
const FONT_SIZES = ['8pt', '9pt', '10pt', '11pt', '12pt', '14pt', '16pt', '18pt', '20pt', '24pt', '28pt', '36pt'];

// One ribbon button. onMouseDown keeps the text selection inside the editor.
function RibbonButton({ title, active, onClick, className = '', children }) {
  return (
    <button
      title={title}
      className={`${className} ${active ? 'active' : ''}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function HomeTab({ quill }) {

  // Formats of the currently selected text, e.g. { bold: true, align: 'center' }
  const [formats, setFormats] = useState({});
  const [fontColor, setFontColor] = useState('#000000');
  const [highlightColor, setHighlightColor] = useState('#ffff00');

  // Format painter, formatting marks, find and replace
  const [painterOn, setPainterOn] = useState(false);
  const [marksOn, setMarksOn] = useState(false);
  const [panel, setPanel] = useState(null);          // null, 'find' or 'replace'
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [findInfo, setFindInfo] = useState('');

  const painterRef = useRef(null);   // { formats, from } while the painter is active
  const matchRef = useRef(null);     // the match we last selected: { index, length }

  // Keep "formats" up to date so buttons can look pressed
  useEffect(() => {
    if (!quill) return;

    const updateFormats = () => {
      const range = quill.getSelection();
      if (range) setFormats(quill.getFormat(range));
    };

    updateFormats();
    quill.on('selection-change', updateFormats);
    quill.on('text-change', updateFormats);

    return () => {
      quill.off('selection-change', updateFormats);
      quill.off('text-change', updateFormats);
    };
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

      // Ignore the selection we copied from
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

  const setFont = (e) => quill && quill.format('font', e.target.value);

  const currentSize = formats.size || '12pt';

  const setSize = (e) => quill && quill.format('size', e.target.value);

  // A+ / A- buttons move one step up or down the size list
  const stepSize = (step) => {
    if (!quill) return;
    const index = FONT_SIZES.indexOf(currentSize);
    const next = FONT_SIZES[index + step];
    if (next) quill.format('size', next);
  };

  const applyColor = (name, value) => {
    if (!quill) return;
    quill.format(name, value);
    if (name === 'color') setFontColor(value);
    else setHighlightColor(value);
  };

  const clearFormatting = () => {
    if (!quill) return;
    const range = quill.getSelection(true);
    quill.removeFormat(range.index, range.length);
  };

  // Change case: converts the text piece by piece, so bold/colors stay in place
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
      // sentence case
      return text.toLowerCase().replace(/(^\s*|[.!?]\s+)([a-z])/g, (m, start, letter) => start + letter.toUpperCase());
    };

    const ops = quill.getContents(range.index, range.length).ops;
    let position = range.index;

    ops.forEach((op) => {
      if (typeof op.insert !== 'string') {
        position += 1;          // an image or other embed: skip it
        return;
      }

      // Split on line breaks so we never touch the paragraph formatting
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

  // ---------- Paragraph ----------

  const setAlign = (value) => quill && quill.format('align', value);
  const isAlign = (value) => (formats.align || false) === value;

  const toggleList = (type) => {
    if (!quill) return;
    quill.format('list', formats.list === type ? false : type);
  };

  const changeIndent = (value) => quill && quill.format('indent', value);

  const setLineSpacing = (e) => {
    if (!quill) return;
    quill.format('lineheight', e.target.value === '' ? false : e.target.value);
  };

  // Show or hide the ¶ marks at the end of every paragraph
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

  const countMatches = (query) => {
    if (!quill || !query) return 0;
    const text = quill.getText().toLowerCase();
    const q = query.toLowerCase();
    let count = 0;
    let index = text.indexOf(q);
    while (index !== -1) {
      count += 1;
      index = text.indexOf(q, index + q.length);
    }
    return count;
  };

  const showMatchCount = (query) => {
    if (!query) {
      setFindInfo('');
      return;
    }
    const count = countMatches(query);
    setFindInfo(count === 0 ? 'No matches' : `${count} match${count > 1 ? 'es' : ''}`);
  };

  // Scroll the page area so the selected text is visible (works while zoomed)
  const scrollToSelection = () => {
    const area = quill.root.closest('.document-area');
    const selection = window.getSelection();
    if (!area || !selection || selection.rangeCount === 0) return;

    const rect = selection.getRangeAt(0).getBoundingClientRect();
    const areaRect = area.getBoundingClientRect();

    if (rect.top < areaRect.top + 40 || rect.bottom > areaRect.bottom - 40) {
      area.scrollTop += rect.top - areaRect.top - areaRect.height / 3;
    }
  };

  const findNext = () => {
    if (!quill || !findText) return;

    const text = quill.getText().toLowerCase();
    const query = findText.toLowerCase();

    const last = matchRef.current;
    const start = last ? last.index + last.length : 0;

    let index = text.indexOf(query, start);
    if (index === -1) index = text.indexOf(query);   // wrap around

    if (index === -1) {
      matchRef.current = null;
      setFindInfo('No matches');
      return;
    }

    matchRef.current = { index, length: query.length };
    quill.setSelection(index, query.length);
    scrollToSelection();
  };

  const replaceOne = () => {
    if (!quill || !findText) return;

    const match = matchRef.current;
    const stillThere =
      match && quill.getText(match.index, match.length).toLowerCase() === findText.toLowerCase();

    // Nothing selected yet: just find the first match
    if (!stillThere) {
      matchRef.current = null;
      findNext();
      return;
    }

    const matchFormats = quill.getFormat(match.index, match.length);
    quill.deleteText(match.index, match.length, 'user');
    if (replaceText) quill.insertText(match.index, replaceText, matchFormats, 'user');

    // Continue searching after the replaced text
    matchRef.current = { index: match.index + replaceText.length, length: 0 };
    findNext();
    showMatchCount(findText);
  };

  const replaceAll = () => {
    if (!quill || !findText) return;

    const text = quill.getText().toLowerCase();
    const query = findText.toLowerCase();

    const positions = [];
    let index = text.indexOf(query);
    while (index !== -1) {
      positions.push(index);
      index = text.indexOf(query, index + query.length);
    }

    if (positions.length === 0) {
      setFindInfo('No matches');
      return;
    }

    // Go from the end so earlier positions stay correct
    for (let i = positions.length - 1; i >= 0; i--) {
      const matchFormats = quill.getFormat(positions[i], query.length);
      quill.deleteText(positions[i], query.length, 'user');
      if (replaceText) quill.insertText(positions[i], replaceText, matchFormats, 'user');
    }

    matchRef.current = null;
    setFindInfo(`${positions.length} replaced`);
  };

  const openPanel = (name) => {
    setPanel(name);
    showMatchCount(findText);
  };

  const closePanel = () => {
    setPanel(null);
    matchRef.current = null;
  };

  return (
    <>
      {/* CLIPBOARD */}
      <div className="ribbon-group">
        <div className="ribbon-group-body">
          <div className="ribbon-controls">
            <RibbonButton title="Paste" className="big-button" onClick={pasteText}>
              <ClipboardPaste size={30} />
              <span>Paste</span>
            </RibbonButton>
          </div>
          <div className="ribbon-stack">
            <RibbonButton title="Cut" onClick={() => copyText(true)}><Scissors size={17} /></RibbonButton>
            <RibbonButton title="Copy" onClick={() => copyText(false)}><Copy size={17} /></RibbonButton>
            <RibbonButton
              title="Format Painter: click, then select the text to format"
              active={painterOn}
              onClick={togglePainter}
            >
              <Paintbrush size={17} />
            </RibbonButton>
          </div>
        </div>
        <span className="ribbon-group-label">Clipboard</span>
      </div>

      <div className="ribbon-divider"></div>

      {/* FONT */}
      <div className="ribbon-group">
        <div className="ribbon-group-body">
          <div className="ribbon-rows">

            <div className="ribbon-controls">
              <select className="font-select" value={formats.font || 'arial'} onChange={setFont}>
                <option value="arial">Arial</option>
                <option value="times-new-roman">Times New Roman</option>
                <option value="georgia">Georgia</option>
                <option value="verdana">Verdana</option>
              </select>

              <select className="font-size-select" value={currentSize} onChange={setSize}>
                {FONT_SIZES.map((size) => (
                  <option key={size} value={size}>{size.replace('pt', '')}</option>
                ))}
              </select>

              <RibbonButton title="Increase Font Size" onClick={() => stepSize(1)}>A⁺</RibbonButton>
              <RibbonButton title="Decrease Font Size" onClick={() => stepSize(-1)}>A⁻</RibbonButton>

              <select
                className="mini-select"
                title="Change Case"
                value=""
                onChange={(e) => changeCase(e.target.value)}
              >
                <option value="" disabled hidden>Aa</option>
                <option value="upper">UPPERCASE</option>
                <option value="lower">lowercase</option>
                <option value="title">Capitalize Each Word</option>
                <option value="sentence">Sentence case</option>
              </select>

              <RibbonButton title="Clear Formatting" onClick={clearFormatting}><RemoveFormatting size={17} /></RibbonButton>
            </div>

            <div className="ribbon-controls">
              <RibbonButton title="Bold" active={!!formats.bold} onClick={() => toggleFormat('bold')}><Bold size={17} /></RibbonButton>
              <RibbonButton title="Italic" active={!!formats.italic} onClick={() => toggleFormat('italic')}><Italic size={17} /></RibbonButton>
              <RibbonButton title="Underline" active={!!formats.underline} onClick={() => toggleFormat('underline')}><Underline size={17} /></RibbonButton>
              <RibbonButton title="Strikethrough" active={!!formats.strike} onClick={() => toggleFormat('strike')}><Strikethrough size={17} /></RibbonButton>
              <RibbonButton title="Subscript" active={formats.script === 'sub'} onClick={() => toggleScript('sub')}><Subscript size={17} /></RibbonButton>
              <RibbonButton title="Superscript" active={formats.script === 'super'} onClick={() => toggleScript('super')}><Superscript size={17} /></RibbonButton>

              <label className="color-button" title="Text Highlight Color">
                <Highlighter size={17} />
                <span className="color-bar" style={{ background: highlightColor }}></span>
                <input
                  type="color"
                  value={highlightColor}
                  onChange={(e) => applyColor('background', e.target.value)}
                />
              </label>

              <label className="color-button" title="Font Color">
                <Baseline size={17} />
                <span className="color-bar" style={{ background: fontColor }}></span>
                <input
                  type="color"
                  value={fontColor}
                  onChange={(e) => applyColor('color', e.target.value)}
                />
              </label>
            </div>

          </div>
        </div>
        <span className="ribbon-group-label">Font</span>
      </div>

      <div className="ribbon-divider"></div>

      {/* PARAGRAPH */}
      <div className="ribbon-group">
        <div className="ribbon-group-body">
          <div className="ribbon-rows">

            <div className="ribbon-controls">
              <RibbonButton title="Bulleted List" active={formats.list === 'bullet'} onClick={() => toggleList('bullet')}><List size={17} /></RibbonButton>
              <RibbonButton title="Numbered List" active={formats.list === 'ordered'} onClick={() => toggleList('ordered')}><ListOrdered size={17} /></RibbonButton>
              <RibbonButton title="Decrease Indent" onClick={() => changeIndent('-1')}><IndentDecrease size={17} /></RibbonButton>
              <RibbonButton title="Increase Indent" onClick={() => changeIndent('+1')}><IndentIncrease size={17} /></RibbonButton>

              <ArrowUpDown size={15} className="select-icon" />
              <select
                className="mini-select spacing-select"
                title="Line Spacing"
                value={formats.lineheight || ''}
                onChange={setLineSpacing}
              >
                <option value="">Default</option>
                <option value="1">1.0</option>
                <option value="1.15">1.15</option>
                <option value="1.5">1.5</option>
                <option value="2">2.0</option>
                <option value="2.5">2.5</option>
                <option value="3">3.0</option>
              </select>

              <RibbonButton title="Show/Hide ¶" active={marksOn} onClick={toggleMarks}><Pilcrow size={17} /></RibbonButton>
            </div>

            <div className="ribbon-controls">
              <RibbonButton title="Align Left" active={isAlign(false)} onClick={() => setAlign(false)}><AlignLeft size={17} /></RibbonButton>
              <RibbonButton title="Center" active={isAlign('center')} onClick={() => setAlign('center')}><AlignCenter size={17} /></RibbonButton>
              <RibbonButton title="Align Right" active={isAlign('right')} onClick={() => setAlign('right')}><AlignRight size={17} /></RibbonButton>
              <RibbonButton title="Justify" active={isAlign('justify')} onClick={() => setAlign('justify')}><AlignJustify size={17} /></RibbonButton>
            </div>

          </div>
        </div>
        <span className="ribbon-group-label">Paragraph</span>
      </div>

      <div className="ribbon-divider"></div>

      {/* STYLES */}
      <div className="ribbon-group">
        <div className="ribbon-group-body">
          <div className="ribbon-controls">
            <RibbonButton
              className="style-card"
              title="Normal"
              active={!formats.header && formats.lineheight !== '1'}
              onClick={() => applyStyle({ header: false, lineheight: false })}
            >
              Normal
            </RibbonButton>
            <RibbonButton
              className="style-card"
              title="No Spacing"
              active={!formats.header && formats.lineheight === '1'}
              onClick={() => applyStyle({ header: false, lineheight: '1' })}
            >
              No Spacing
            </RibbonButton>
            <RibbonButton
              className="style-card style-h1"
              title="Heading 1"
              active={formats.header === 1}
              onClick={() => applyStyle({ header: 1 })}
            >
              Heading 1
            </RibbonButton>
            <RibbonButton
              className="style-card style-h2"
              title="Heading 2"
              active={formats.header === 2}
              onClick={() => applyStyle({ header: 2 })}
            >
              Heading 2
            </RibbonButton>
          </div>
        </div>
        <span className="ribbon-group-label">Styles</span>
      </div>

      <div className="ribbon-divider"></div>

      {/* EDITING */}
      <div className="ribbon-group">
        <div className="ribbon-group-body">
          <div className="ribbon-stack">
            <RibbonButton className="text-row" title="Find" active={panel === 'find'} onClick={() => openPanel('find')}>
              <Search size={16} /> Find
            </RibbonButton>
            <RibbonButton className="text-row" title="Replace" active={panel === 'replace'} onClick={() => openPanel('replace')}>
              <ReplaceIcon size={16} /> Replace
            </RibbonButton>
            <RibbonButton className="text-row" title="Select All" onClick={selectAll}>
              <TextSelect size={16} /> Select All
            </RibbonButton>
          </div>
        </div>
        <span className="ribbon-group-label">Editing</span>
      </div>

      {/* FIND AND REPLACE PANEL (opens beside the Editing group) */}
      {panel && (
        <>
          <div className="ribbon-divider"></div>

          <div className="ribbon-group">
            <div className="ribbon-group-body">
              <div className="find-panel">

                <div className="find-row">
                  <input
                    type="text"
                    placeholder="Find"
                    value={findText}
                    onChange={(e) => {
                      setFindText(e.target.value);
                      matchRef.current = null;
                      showMatchCount(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') findNext();
                    }}
                  />
                  <RibbonButton className="text-button" title="Find Next" onClick={findNext}>Find Next</RibbonButton>
                  <RibbonButton title="Close" onClick={closePanel}><X size={15} /></RibbonButton>
                </div>

                {panel === 'replace' && (
                  <div className="find-row">
                    <input
                      type="text"
                      placeholder="Replace with"
                      value={replaceText}
                      onChange={(e) => setReplaceText(e.target.value)}
                    />
                    <RibbonButton className="text-button" title="Replace" onClick={replaceOne}>Replace</RibbonButton>
                    <RibbonButton className="text-button" title="Replace All" onClick={replaceAll}>Replace All</RibbonButton>
                  </div>
                )}

                <span className="find-info">{findInfo}</span>

              </div>
            </div>
            <span className="ribbon-group-label">{panel === 'replace' ? 'Replace' : 'Find'}</span>
          </div>
        </>
      )}
    </>
  );
}

export default HomeTab;