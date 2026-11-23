import { notify } from '../../../utils/notify';
import { useState, useEffect } from 'react';
import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup, RibbonCol } from '../ribbon/RibbonLayout';

import FieldDialog from '../../../components/insertFeatures/FieldDialog';
import { MenuList, MenuItem, MenuSeparator } from '../../../components/tabFeatures/Modal';
import {
  PAGE_SIZES,
  MARGIN_PRESETS,
  DEFAULT_PAGE_SETUP,
  SPACING_STEPS,
  NO_OBJECT_MESSAGE,
  changeLeftIndent,
  changeRightIndent,
  setSpacing,
  currentSpacing,
  setupLayoutFeatures,
  getSelectedObject,
  setPosition,
  setWrap,
  bringForward,
  alignObject,
  rotateObject
} from '../../../components/tabFeatures/layoutFeatures';

import '../../../components/tabFeatures/tabFeatures.css';

// Layout tab. Page setup (margins / orientation / size) lives in Editor.jsx state because the
// page pagination depends on it; everything else works straight on the Quill editor.
function LayoutTab({ quill, pageSetup = DEFAULT_PAGE_SETUP, setPageSetup }) {
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    if (quill) setupLayoutFeatures(quill);
  }, [quill]);

  const update = (patch) => {
    if (setPageSetup) setPageSetup({ ...pageSetup, ...patch });
  };

  // run an action on the selected picture / shape / text box
  const withObject = (fn) => {
    if (!quill) return;
    const el = getSelectedObject();
    if (!el) {
      notify(NO_OBJECT_MESSAGE);
      return;
    }
    fn(el);
  };

  const inches = (px) => Math.round((px / 96) * 100) / 100;

  const spacingMenu = (which, label) => (close) => {
    const current = currentSpacing(quill, which);
    return (
      <MenuList>
        {SPACING_STEPS.map((pt) => (
          <MenuItem
            key={pt}
            active={current === pt}
            onClick={() => { setSpacing(quill, which, pt); close(); }}
          >
            {pt === 0 ? `No space ${label}` : `${pt} pt`}
          </MenuItem>
        ))}
      </MenuList>
    );
  };

  const indentMenu = (change) => (close) => (
    <MenuList>
      <MenuItem onClick={() => { change(quill, 1); close(); }}>Increase</MenuItem>
      <MenuItem onClick={() => { change(quill, -1); close(); }}>Decrease</MenuItem>
      <MenuSeparator />
      <MenuItem onClick={() => { change(quill, 0); close(); }}>Reset to 0</MenuItem>
    </MenuList>
  );

  return (
    <>
      <RibbonGroup title="Page Setup">
        <RibbonButton
          size="big"
          icon="margins"
          label="Margins"
          tip="Set the page margins"
          popup={(close) => (
            <MenuList>
              {MARGIN_PRESETS.map((m) => (
                <MenuItem
                  key={m.id}
                  active={pageSetup.margin === m.px}
                  hint={m.desc}
                  onClick={() => { update({ margin: m.px }); close(); }}
                >
                  {m.label}
                </MenuItem>
              ))}
              <MenuSeparator />
              <MenuItem onClick={() => { close(); setDialog('margins'); }}>
                Custom Margins…
              </MenuItem>
            </MenuList>
          )}
        />

        <RibbonButton
          size="big"
          icon="orient"
          label="Orientation"
          tip="Portrait or landscape"
          popup={(close) => (
            <MenuList>
              <MenuItem
                active={pageSetup.orientation === 'portrait'}
                onClick={() => { update({ orientation: 'portrait' }); close(); }}
              >
                Portrait
              </MenuItem>
              <MenuItem
                active={pageSetup.orientation === 'landscape'}
                onClick={() => { update({ orientation: 'landscape' }); close(); }}
              >
                Landscape
              </MenuItem>
            </MenuList>
          )}
        />

        <RibbonButton
          size="big"
          icon="paper"
          label="Size"
          tip="Page Size"
          popup={(close) => (
            <MenuList>
              {Object.entries(PAGE_SIZES).map(([id, s]) => (
                <MenuItem
                  key={id}
                  active={pageSetup.size === id}
                  hint={s.desc}
                  onClick={() => { update({ size: id }); close(); }}
                >
                  {s.label}
                </MenuItem>
              ))}
            </MenuList>
          )}
        />

        {/* Columns would need the page layout engine to flow text between columns. */}
        <RibbonButton
          size="big"
          icon="columns"
          label="Columns"
          tip="Not available yet: needs a column-aware page layout engine"
          disabled
        />
      </RibbonGroup>

      <RibbonGroup title="Paragraph">
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="indent"
            label="Indent Left"
            tip="Move the paragraph away from the left margin"
            popup={indentMenu(changeLeftIndent)}
          />
          <RibbonButton
            showLabel
            wide
            icon="outdent"
            label="Indent Right"
            tip="Move the paragraph away from the right margin"
            popup={indentMenu(changeRightIndent)}
          />
        </RibbonCol>
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="parspacing"
            label="Spacing Before"
            tip="Space above the paragraph"
            popup={spacingMenu('spacebefore', 'before')}
          />
          <RibbonButton
            showLabel
            wide
            icon="parspacing"
            label="Spacing After"
            tip="Space below the paragraph"
            popup={spacingMenu('spaceafter', 'after')}
          />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Arrange">
        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="position"
            label="Position"
            tip="Place the selected object on the page"
            popup={(close) => (
              <MenuList>
                <MenuItem onClick={() => { withObject((el) => setPosition(el, 'inline')); close(); }}>In line with text</MenuItem>
                <MenuItem onClick={() => { withObject((el) => setPosition(el, 'left')); close(); }}>Left (text wraps right)</MenuItem>
                <MenuItem onClick={() => { withObject((el) => setPosition(el, 'center')); close(); }}>Center</MenuItem>
                <MenuItem onClick={() => { withObject((el) => setPosition(el, 'right')); close(); }}>Right (text wraps left)</MenuItem>
              </MenuList>
            )}
          />
          <RibbonButton
            showLabel
            wide
            icon="wrap"
            label="Wrap Text"
            tip="How text flows around the selected object"
            popup={(close) => (
              <MenuList>
                <MenuItem onClick={() => { withObject((el) => setWrap(el, 'inline')); close(); }}>In line with text</MenuItem>
                <MenuItem onClick={() => { withObject((el) => setWrap(el, 'square')); close(); }}>Square</MenuItem>
                <MenuItem onClick={() => { withObject((el) => setWrap(el, 'topbottom')); close(); }}>Top and bottom</MenuItem>
                <MenuItem onClick={() => { withObject((el) => setWrap(el, 'behind')); close(); }}>Behind text</MenuItem>
                <MenuItem onClick={() => { withObject((el) => setWrap(el, 'front')); close(); }}>In front of text</MenuItem>
              </MenuList>
            )}
          />
        </RibbonCol>

        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="bring"
            label="Bring Forward"
            tip="Move the selected object up one layer"
            onClick={() => withObject((el) => bringForward(el, 1))}
          />
          <RibbonButton
            showLabel
            wide
            icon="send"
            label="Send Backward"
            tip="Move the selected object down one layer"
            onClick={() => withObject((el) => bringForward(el, -1))}
          />
        </RibbonCol>

        <RibbonCol>
          <RibbonButton
            showLabel
            wide
            icon="alignobj"
            label="Align"
            tip="Align the selected object"
            popup={(close) => (
              <MenuList>
                <MenuItem onClick={() => { withObject((el) => alignObject(quill, el, 'left')); close(); }}>Align Left</MenuItem>
                <MenuItem onClick={() => { withObject((el) => alignObject(quill, el, 'center')); close(); }}>Align Center</MenuItem>
                <MenuItem onClick={() => { withObject((el) => alignObject(quill, el, 'right')); close(); }}>Align Right</MenuItem>
                <MenuSeparator />
                <MenuItem onClick={() => { withObject((el) => alignObject(quill, el, 'top')); close(); }}>Align Top</MenuItem>
                <MenuItem onClick={() => { withObject((el) => alignObject(quill, el, 'middle')); close(); }}>Align Middle</MenuItem>
                <MenuItem onClick={() => { withObject((el) => alignObject(quill, el, 'bottom')); close(); }}>Align Bottom</MenuItem>
              </MenuList>
            )}
          />
          <RibbonButton
            showLabel
            wide
            icon="groupobj"
            label="Group"
            tip="Grouping objects is not available yet"
            disabled
          />
          <RibbonButton
            showLabel
            wide
            icon="rotate"
            label="Rotate"
            tip="Rotate or flip the selected object"
            popup={(close) => (
              <MenuList>
                <MenuItem onClick={() => { withObject((el) => rotateObject(el, 'right')); close(); }}>Rotate Right 90°</MenuItem>
                <MenuItem onClick={() => { withObject((el) => rotateObject(el, 'left')); close(); }}>Rotate Left 90°</MenuItem>
                <MenuItem onClick={() => { withObject((el) => rotateObject(el, 'flipy')); close(); }}>Flip Vertical</MenuItem>
                <MenuItem onClick={() => { withObject((el) => rotateObject(el, 'flipx')); close(); }}>Flip Horizontal</MenuItem>
                <MenuSeparator />
                <MenuItem onClick={() => { withObject((el) => rotateObject(el, 'reset')); close(); }}>Reset</MenuItem>
              </MenuList>
            )}
          />
        </RibbonCol>
      </RibbonGroup>

      {dialog === 'margins' && (
        <FieldDialog
          title="Custom Margins"
          fields={[
            {
              name: 'inches',
              label: 'All sides (inches, 0.25 to 2.5)',
              placeholder: '1',
              value: String(inches(pageSetup.margin))
            }
          ]}
          validate={({ inches: v }) => {
            const n = Number(v);
            return Number.isFinite(n) && n >= 0.25 && n <= 2.5
              ? ''
              : 'Type a number from 0.25 to 2.5.';
          }}
          submitLabel="OK"
          onSubmit={({ inches: v }) => {
            update({ margin: Math.round(Number(v) * 96) });
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

export default LayoutTab;
