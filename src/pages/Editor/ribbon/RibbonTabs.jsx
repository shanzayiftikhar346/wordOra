import { Lock } from 'lucide-react';

// The tab bar: a coloured File tab, then the Word tabs with an animated underline.
// Double-click a tab to collapse or expand the ribbon.
// "rightSlot" is where the Share button goes.
// "canUseTab" (optional) tells which tabs are open; the others show a lock (guests).
function RibbonTabs({
  tabs,
  activeTab,
  onSelectTab,
  onFileClick,
  onToggleCollapse,
  rightSlot,
  canUseTab = () => true,
}) {
  const fileAllowed = canUseTab('File');

  return (
    <div className="wo-tabsbar" role="tablist" aria-label="Ribbon tabs">
      <button
        type="button"
        className={`wo-tab file${fileAllowed ? '' : ' locked'}`}
        title={fileAllowed ? undefined : 'Sign in to use the File menu'}
        onClick={onFileClick}
      >
        File
        {!fileAllowed && <Lock size={12} className="wo-lock" />}
      </button>

      {tabs.map((tab) => {
        const allowed = canUseTab(tab);
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={`wo-tab${activeTab === tab ? ' on' : ''}${allowed ? '' : ' locked'}`}
            title={allowed ? undefined : 'Sign in to use this tab'}
            onClick={() => onSelectTab(tab)}
            onDoubleClick={onToggleCollapse}
          >
            {tab}
            {!allowed && <Lock size={12} className="wo-lock" />}
          </button>
        );
      })}

      {rightSlot}
    </div>
  );
}

export default RibbonTabs;