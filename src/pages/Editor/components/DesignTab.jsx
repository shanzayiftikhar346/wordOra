import { useState } from 'react';
import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup } from '../ribbon/RibbonLayout';
import { RibbonGallery, GalleryItem } from '../ribbon/RibbonGallery';
import { PALETTE } from '../ribbon/colorPalette';
import Modal, { MenuList, MenuItem, MenuSeparator } from '../../../components/tabFeatures/Modal';
import {
  pageDesignStore,
  setDesign,
  patchDesign,
  DEFAULT_DESIGN,
  useDesignValue
} from '../../../components/pageDesign/pageDesign';
import {
  THEMES,
  COLOR_SETS,
  FONT_SETS,
  STYLE_SETS,
  SPACINGS,
  activeThemeId
} from '../../../components/pageDesign/designTheme';
import '../../../components/tabFeatures/tabFeatures.css';

// Design tab. Every choice is stored in the shared page design (saved with the document):
// the editor and the print pages read it from there.

const WATERMARK_PRESETS = ['CONFIDENTIAL', 'DRAFT', 'DO NOT COPY', 'SAMPLE', 'URGENT', 'ASAP'];
const BORDER_STYLES = [
  ['none', 'None'],
  ['solid', 'Solid line'],
  ['dashed', 'Dashed'],
  ['dotted', 'Dotted'],
  ['double', 'Double line'],
  ['groove', 'Groove'],
  ['ridge', 'Ridge'],
  ['shadow', 'Shadow box']
];

const swatchStrip = (colors) => (
  <span style={{ display: 'inline-flex', gap: 2, marginRight: 8 }}>
    {colors.map((c) => (
      <span key={c} style={{ width: 12, height: 12, background: c, border: '1px solid #c8cbd6' }} />
    ))}
  </span>
);

function PaletteGrid({ value, onPick }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 18px)', gap: 3, padding: 8 }}>
      {PALETTE.map((c) => (
        <button
          key={c}
          type="button"
          title={c}
          aria-label={c}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(c)}
          style={{
            width: 18,
            height: 18,
            background: c,
            cursor: 'pointer',
            padding: 0,
            border: value.toLowerCase() === c ? '2px solid #0646b5' : '1px solid #c8cbd6'
          }}
        />
      ))}
    </div>
  );
}

function PageColorMenu({ close }) {
  const color = useDesignValue((d) => d.pageColor);
  const pick = (c) => { setDesign({ pageColor: c }); close(); };

  return (
    <div>
      <PaletteGrid value={color} onPick={pick} />
      <MenuList>
        <MenuItem active={color === '#ffffff'} onClick={() => pick('#ffffff')}>No Color (white)</MenuItem>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '4px 10px', fontSize: 13 }}>
          More colors…
          <input type="color" value={color} onChange={(e) => setDesign({ pageColor: e.target.value })} />
        </label>
      </MenuList>
    </div>
  );
}

function BorderDialog({ onClose }) {
  const current = pageDesignStore.get().border;
  const [style, setStyle] = useState(current.style);
  const [color, setColor] = useState(current.color);
  const [width, setWidth] = useState(current.width);
  const [inset, setInset] = useState(current.inset);

  const apply = () => {
    patchDesign('border', { style, color, width: Number(width), inset: Number(inset) });
    onClose();
  };

  const row = { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 };
  const lab = { width: 110, fontSize: 13 };

  return (
    <Modal
      title="Page Borders"
      width={420}
      onClose={onClose}
      buttons={
        <>
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="button" className="dialog-primary" onClick={apply}>OK</button>
        </>
      }
    >
      <div style={row}>
        <span style={lab}>Style</span>
        <select value={style} onChange={(e) => setStyle(e.target.value)} style={{ flex: 1 }}>
          {BORDER_STYLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <div style={row}>
        <span style={lab}>Color</span>
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
      </div>
      <div style={row}>
        <span style={lab}>Width (px)</span>
        <input type="number" min="1" max="12" value={width} onChange={(e) => setWidth(e.target.value)} style={{ width: 80 }} />
      </div>
      <div style={row}>
        <span style={lab}>From page edge (px)</span>
        <input type="number" min="8" max="36" value={inset} onChange={(e) => setInset(e.target.value)} style={{ width: 80 }} />
      </div>
      <div style={{ fontSize: 12, color: '#5b6275' }}>The border is drawn on every page.</div>
    </Modal>
  );
}

function WatermarkDialog({ onClose }) {
  const current = pageDesignStore.get().watermark;
  const [text, setText] = useState(current.text);
  const [layout, setLayout] = useState(current.layout);
  const [color, setColor] = useState(current.color);
  const [size, setSize] = useState(current.size);
  const [opacity, setOpacity] = useState(current.opacity);
  const [error, setError] = useState('');

  const apply = () => {
    if (!text.trim()) {
      setError('Type the watermark text, or use Remove Watermark.');
      return;
    }
    patchDesign('watermark', {
      text: text.trim(), layout, color, size: Number(size), opacity: Number(opacity)
    });
    onClose();
  };

  const row = { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 };
  const lab = { width: 90, fontSize: 13 };

  return (
    <Modal
      title="Custom Watermark"
      width={420}
      onClose={onClose}
      buttons={
        <>
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="button" className="dialog-primary" onClick={apply}>OK</button>
        </>
      }
    >
      <div style={row}>
        <span style={lab}>Text</span>
        <input
          type="text"
          autoFocus
          maxLength={60}
          value={text}
          onChange={(e) => { setText(e.target.value); setError(''); }}
          style={{ flex: 1 }}
        />
      </div>
      <div style={row}>
        <span style={lab}>Layout</span>
        <select value={layout} onChange={(e) => setLayout(e.target.value)} style={{ flex: 1 }}>
          <option value="diagonal">Diagonal</option>
          <option value="horizontal">Horizontal</option>
        </select>
      </div>
      <div style={row}>
        <span style={lab}>Color</span>
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
      </div>
      <div style={row}>
        <span style={lab}>Size</span>
        <input type="number" min="24" max="240" value={size} onChange={(e) => setSize(e.target.value)} style={{ width: 80 }} />
      </div>
      <div style={row}>
        <span style={lab}>Opacity</span>
        <input type="range" min="0.05" max="1" step="0.05" value={opacity} onChange={(e) => setOpacity(e.target.value)} />
        <span style={{ fontSize: 12 }}>{Math.round(opacity * 100)}%</span>
      </div>
      {error && <div style={{ color: '#b00020', fontSize: 13 }}>{error}</div>}
    </Modal>
  );
}

function DesignTab({ quill }) {
  const design = useDesignValue((d) => d);
  const [dialog, setDialog] = useState(null);
  const themeId = activeThemeId(design);

  const applyTheme = (t) =>
    setDesign({ theme: t.id, colors: t.colors, fonts: t.fonts, style: t.style });

  // Individual choices make the document a custom mix of a theme
  const choose = (patch) => setDesign({ ...patch, theme: '' });

  // Spacing for the paragraphs that are selected (stored in the text itself)
  const spaceSelection = (s) => {
    if (!quill) return;
    const range = quill.getSelection(true);
    if (!range) return;
    quill.formatLine(range.index, range.length, 'lineheight', s.line === null ? false : String(s.line), 'user');
    quill.formatLine(
      range.index,
      range.length,
      'spaceafter',
      s.after === null || s.after === 0 ? false : `${Math.round((s.after * 4) / 3)}px`,
      'user'
    );
  };

  const setWatermark = (text) =>
    patchDesign('watermark', { ...DEFAULT_DESIGN.watermark, ...pageDesignStore.get().watermark, text });

  return (
    <>
      <RibbonGroup title="Document Formatting">
        <RibbonGallery columns={4}>
          {STYLE_SETS.map((s) => (
            <GalleryItem
              key={s.id}
              label={s.label}
              tip={`${s.label} – ${s.hint}`}
              active={design.style === s.id}
              onClick={() => choose({ style: s.id })}
            />
          ))}
        </RibbonGallery>

        <RibbonButton
          size="big"
          icon="theme"
          label="Themes"
          tip="Coordinated colors, fonts and heading styles"
          popup={(close) => (
            <MenuList>
              {THEMES.map((t) => (
                <MenuItem key={t.id} active={themeId === t.id} onClick={() => { applyTheme(t); close(); }}>
                  {swatchStrip(COLOR_SETS.find((c) => c.id === t.colors).swatches)}
                  {t.label}
                </MenuItem>
              ))}
            </MenuList>
          )}
        />

        <RibbonButton
          size="big"
          icon="palette"
          label="Colors"
          tip="Theme colors for headings, links and tables"
          popup={(close) => (
            <MenuList>
              {COLOR_SETS.map((c) => (
                <MenuItem key={c.id} active={design.colors === c.id} onClick={() => { choose({ colors: c.id }); close(); }}>
                  {swatchStrip(c.swatches)}
                  {c.label}
                </MenuItem>
              ))}
            </MenuList>
          )}
        />

        <RibbonButton
          size="big"
          icon="fonts"
          label="Fonts"
          tip="Heading and body font pairs"
          popup={(close) => (
            <MenuList>
              {FONT_SETS.map((f) => (
                <MenuItem key={f.id} active={design.fonts === f.id} onClick={() => { choose({ fonts: f.id }); close(); }}>
                  {f.label}
                </MenuItem>
              ))}
            </MenuList>
          )}
        />

        <RibbonButton
          size="big"
          icon="parspacing"
          label="Paragraph Spacing"
          tip="Line and paragraph spacing"
          popup={(close) => (
            <MenuList>
              <div className="wo-mlabel" style={{ padding: '4px 10px', fontSize: 12, color: '#5b6275' }}>Whole document</div>
              {SPACINGS.map((s) => (
                <MenuItem key={s.id} active={design.spacing === s.id} onClick={() => { setDesign({ spacing: s.id }); close(); }}>
                  {s.label}
                </MenuItem>
              ))}
              <MenuSeparator />
              <div className="wo-mlabel" style={{ padding: '4px 10px', fontSize: 12, color: '#5b6275' }}>Selected paragraphs</div>
              {SPACINGS.map((s) => (
                <MenuItem key={'sel' + s.id} disabled={!quill} onClick={() => { spaceSelection(s); close(); }}>
                  {s.label}
                </MenuItem>
              ))}
            </MenuList>
          )}
        />
      </RibbonGroup>

      <RibbonGroup title="Page Background">
        <RibbonButton
          size="big"
          icon="watermark"
          label="Watermark"
          tip="Text behind the content on every page"
          popup={(close) => (
            <MenuList>
              {WATERMARK_PRESETS.map((t) => (
                <MenuItem key={t} active={design.watermark.text === t} onClick={() => { setWatermark(t); close(); }}>
                  {t}
                </MenuItem>
              ))}
              <MenuSeparator />
              <MenuItem onClick={() => { close(); setDialog('watermark'); }}>Custom Watermark…</MenuItem>
              <MenuItem disabled={!design.watermark.text} onClick={() => { setWatermark(''); close(); }}>
                Remove Watermark
              </MenuItem>
            </MenuList>
          )}
        />

        <RibbonButton
          size="big"
          icon="fill"
          label="Page Color"
          tip="Background color of every page"
          popup={(close) => <PageColorMenu close={close} />}
        />

        <RibbonButton
          size="big"
          icon="pageborder"
          label="Page Borders"
          tip="Border around every page"
          onClick={() => setDialog('border')}
        />
      </RibbonGroup>

      {dialog === 'border' && <BorderDialog onClose={() => setDialog(null)} />}
      {dialog === 'watermark' && <WatermarkDialog onClose={() => setDialog(null)} />}
    </>
  );
}

export default DesignTab;
