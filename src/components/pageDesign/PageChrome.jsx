// PageChrome.jsx — draws the header, footer, page numbers, page border and watermark on EVERY
// page of the editor. It sits inside .document-page, around the Quill editor:
//   <PageChrome layer="back" />   border + watermark, BEHIND the text
//   <Quill editor />
//   <PageChrome layer="front" />  header / footer / page numbers, in the margins
//
// One header and one footer exist per document. Every page shows a copy of them, so editing
// one (double-click it, or Insert > Header) changes all pages at once.
import { useEffect, useRef } from 'react';
import { AlignLeft, AlignCenter, AlignRight } from 'lucide-react';
import {
  pageChromeSpec,
  pageDesignStore,
  hfUiStore,
  patchDesign,
  GEOM
} from './pageDesign';
import { useStore } from '../tabFeatures/featureStore';
import './pageDesign.css';

function ZoneEditor({ which, value, align }) {
  const ref = useRef(null);
  const ui = hfUiStore;
  const alignKey = which === 'header' ? 'headerAlign' : 'footerAlign';

  useEffect(() => {
    if (ref.current) {
      ref.current.focus();
      const end = ref.current.value.length;
      ref.current.setSelectionRange(end, end);
    }
  }, []);

  const done = () => ui.set({ editing: null });

  return (
    <div
      className="wo-hf-edit"
      onBlur={(e) => {
        // leaving the whole editor (not just moving to its own buttons) finishes editing
        if (!e.currentTarget.contains(e.relatedTarget)) done();
      }}
    >
      <div className="wo-hf-bar" onMouseDown={(e) => e.preventDefault()}>
        <span className="wo-hf-name">{which === 'header' ? 'Header' : 'Footer'}</span>
        {[['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]].map(([a, Icon]) => (
          <button
            key={a}
            type="button"
            className={align === a ? 'on' : ''}
            title={`Align ${a}`}
            onClick={() => patchDesign('headerFooter', { [alignKey]: a })}
          >
            <Icon size={14} />
          </button>
        ))}
        <button
          type="button"
          title="Remove this header / footer"
          onClick={() => {
            patchDesign('headerFooter', { [which]: '' });
            done();
          }}
        >
          Remove
        </button>
        <button type="button" className="primary" onClick={done}>Done</button>
      </div>
      <textarea
        ref={ref}
        className="wo-hf-text"
        value={value}
        rows={Math.max(1, value.split('\n').length)}
        maxLength={2000}
        spellCheck
        placeholder={`${which === 'header' ? 'Header' : 'Footer'} (use {page} for the page number)`}
        style={{ textAlign: align }}
        onChange={(e) => patchDesign('headerFooter', { [which]: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            done();
          }
        }}
      />
    </div>
  );
}

function PageChrome({ layer, dims, pageCount, pageGap }) {
  const design = useStore(pageDesignStore);
  const ui = useStore(hfUiStore);
  const pages = [];

  for (let i = 0; i < pageCount; i++) {
    pages.push(pageChromeSpec(design, dims, i, pageCount));
  }

  const edit = (which, page) => hfUiStore.set({ editing: which, editPage: page });

  if (layer === 'back') {
    return (
      <div className="wo-chrome wo-chrome-back" aria-hidden="true">
        {pages.map((spec, i) => {
          const top = i * (dims.height + pageGap);
          return (
            <div key={i} className="wo-chrome-page" style={{ top, width: dims.width, height: dims.height }}>
              {spec.border && (
                <div
                  className="wo-chrome-border"
                  style={{
                    left: spec.border.inset,
                    top: spec.border.inset,
                    width: dims.width - spec.border.inset * 2,
                    height: dims.height - spec.border.inset * 2,
                    ...spec.border.css
                  }}
                />
              )}
              {spec.watermark && (
                <div
                  className="wo-chrome-watermark"
                  style={{
                    fontSize: spec.watermark.size,
                    color: spec.watermark.color,
                    opacity: spec.watermark.opacity,
                    transform: `translate(-50%, -50%) rotate(${spec.watermark.angle}deg)`
                  }}
                >
                  {spec.watermark.text}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  const hf = design.headerFooter;

  return (
    <div className="wo-chrome wo-chrome-front">
      {pages.map((spec, i) => {
        const top = i * (dims.height + pageGap);

        const zone = (which, z) => {
          const editingHere = ui.editing === which && ui.editPage === i;
          const text = hf[which];
          if (!z && !editingHere) return null;

          const box = z || {
            top: which === 'header' ? GEOM.EDGE : dims.height - GEOM.EDGE - GEOM.LINE,
            left: Math.max(24, dims.margin),
            width: dims.width - Math.max(24, dims.margin) * 2,
            height: GEOM.LINE,
            rows: []
          };

          return (
            <div
              key={which}
              className={`wo-hf-zone wo-hf-${which}${editingHere ? ' editing' : ''}`}
              style={{ top: box.top, left: box.left, width: box.width }}
              title={`Double-click to edit the ${which}`}
              onDoubleClick={() => edit(which, i)}
            >
              {box.rows.map((row, k) => {
                if (editingHere && row.kind === 'text') return null;
                return (
                  <div
                    key={k}
                    className={`wo-hf-row${row.kind === 'page' ? ' wo-hf-pageno' : ''}`}
                    style={{ textAlign: row.align }}
                  >
                    {row.text}
                  </div>
                );
              })}
              {editingHere && (
                <ZoneEditor
                  which={which}
                  value={text}
                  align={which === 'header' ? hf.headerAlign : hf.footerAlign}
                />
              )}
            </div>
          );
        };

        return (
          <div key={i} className="wo-chrome-page" style={{ top, width: dims.width, height: dims.height }}>
            {zone('header', spec.header)}
            {zone('footer', spec.footer)}
          </div>
        );
      })}
    </div>
  );
}

export default PageChrome;
