// The tab bar: a coloured File tab, then the Word tabs with an animated underline.
// Double-click a tab to collapse or expand the ribbon.
// "rightSlot" is where the Share button goes.
function RibbonTabs({ tabs, activeTab, onSelectTab, onFileClick, onToggleCollapse, rightSlot }) {
  return (
    <div className="wo-tabsbar" role="tablist" aria-label="Ribbon tabs">
      <button type="button" className="wo-tab file" onClick={onFileClick}>File</button>

      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={activeTab === tab}
          className={`wo-tab${activeTab === tab ? ' on' : ''}`}
          onClick={() => onSelectTab(tab)}
          onDoubleClick={onToggleCollapse}
        >
          {tab}
        </button>
      ))}

      {rightSlot}
    </div>
  );
}

export default RibbonTabs;