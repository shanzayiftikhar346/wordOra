// PageNumberMenu.jsx — popup for Insert > Page Number.
// Everything it does goes through the shared page-design store, so the number appears on
// every page, updates by itself and is saved with the document.
import { pageDesignStore, patchDesign, PAGE_NUMBER_FORMATS, useDesignValue } from './pageDesign';
import { MenuList, MenuItem, MenuSeparator } from '../tabFeatures/Modal';

const POSITIONS = [
  ['top', 'left', 'Top of Page – Left'],
  ['top', 'center', 'Top of Page – Center'],
  ['top', 'right', 'Top of Page – Right'],
  ['bottom', 'left', 'Bottom of Page – Left'],
  ['bottom', 'center', 'Bottom of Page – Center'],
  ['bottom', 'right', 'Bottom of Page – Right']
];

export default function PageNumberMenu({ close }) {
  const pn = useDesignValue((d) => d.pageNumber);
  const set = (patch) => patchDesign('pageNumber', patch);

  return (
    <MenuList>
      {POSITIONS.map(([position, align, label]) => (
        <MenuItem
          key={position + align}
          active={pn.enabled && pn.position === position && pn.align === align}
          onClick={() => { set({ enabled: true, position, align }); close(); }}
        >
          {label}
        </MenuItem>
      ))}
      <MenuSeparator />
      <div className="wo-mlabel" style={{ padding: '4px 10px', fontSize: 12, color: '#5b6275' }}>Number format</div>
      {PAGE_NUMBER_FORMATS.map((f) => (
        <MenuItem key={f.id} active={pn.format === f.id} onClick={() => set({ format: f.id })}>
          {f.label}
        </MenuItem>
      ))}
      <MenuSeparator />
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '4px 10px', fontSize: 13 }}>
        Start at
        <input
          type="number"
          min="1"
          max="9999"
          value={pn.startAt}
          style={{ width: 70 }}
          onChange={(e) => set({ startAt: Math.max(1, Math.min(9999, parseInt(e.target.value, 10) || 1)) })}
        />
      </label>
      <MenuSeparator />
      <MenuItem disabled={!pn.enabled} onClick={() => { set({ enabled: false }); close(); }}>
        Remove Page Numbers
      </MenuItem>
    </MenuList>
  );
}

export { pageDesignStore };
