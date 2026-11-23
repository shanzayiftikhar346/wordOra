import Modal from '../../../components/tabFeatures/Modal';

// Only shortcuts that are really wired up are listed here:
//  - Bold / Italic / Underline / Undo / Redo: Quill's built-in keyboard bindings
//  - Cut / Copy / Paste / Select all: the browser
//  - Find / Replace / Go to / Print / Save / this list: Editor.jsx
const isMac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || '');
const MOD = isMac ? '⌘' : 'Ctrl';
const SHIFT = isMac ? '⇧' : 'Shift';

const GROUPS = [
  {
    title: 'Text',
    rows: [
      ['Bold', [MOD, 'B']],
      ['Italic', [MOD, 'I']],
      ['Underline', [MOD, 'U']],
    ],
  },
  {
    title: 'Editing',
    rows: [
      ['Undo', [MOD, 'Z']],
      ['Redo', [MOD, SHIFT, 'Z']],
      ...(isMac ? [] : [['Redo (alternative)', [MOD, 'Y']]]),
      ['Cut', [MOD, 'X']],
      ['Copy', [MOD, 'C']],
      ['Paste', [MOD, 'V']],
      ['Select all', [MOD, 'A']],
    ],
  },
  {
    title: 'Find',
    rows: [
      ['Find', [MOD, 'F']],
      ['Replace', [MOD, 'H']],
      ['Go to', [MOD, 'G']],
    ],
  },
  {
    title: 'Document',
    rows: [
      ['Save', [MOD, 'S']],
      ['Print', [MOD, 'P']],
      ['Close a dialog', ['Esc']],
      ['Show this list', [MOD, '/']],
    ],
  },
];

function ShortcutsDialog({ onClose }) {
  return (
    <Modal title="Keyboard shortcuts" width="min(560px, 94vw)" onClose={onClose}>
      <div className="wo-shortcuts">
        {GROUPS.map((group) => (
          <section key={group.title} className="wo-shortcuts-group">
            <h4>{group.title}</h4>
            <dl>
              {group.rows.map(([label, keys]) => (
                <div key={label} className="wo-shortcuts-row">
                  <dt>{label}</dt>
                  <dd>
                    {keys.map((key, index) => (
                      <span key={key + index}>
                        {index > 0 && <span className="wo-shortcuts-plus" aria-hidden="true">+</span>}
                        <kbd>{key}</kbd>
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}

export default ShortcutsDialog;
