import { useState } from 'react';
import './Ribbon.css';
import RibbonTabs from './RibbonTabs';
import RibbonTooltip from './RibbonTooltip';
import { RibbonPanel } from './RibbonLayout';

// The whole ribbon: tab bar + the panel of the selected tab.
// The tab's own content (HomeTab, InsertTab, ...) is passed in as children.
// "canUseTab" and "onLocked" (optional) lock tabs for guests.
function Ribbon({
  tabs,
  activeTab,
  onSelectTab,
  onFileClick,
  rightSlot,
  children,
  canUseTab,
  onLocked,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const selectTab = (tab) => {
    if (canUseTab && !canUseTab(tab)) {
      if (onLocked) onLocked(tab);   // a guest clicked a locked tab
      return;
    }
    setCollapsed(false);          // choosing a tab always opens the ribbon again
    onSelectTab(tab);
  };

  return (
    <div className="wo-ribbon">
      <RibbonTabs
        tabs={tabs}
        activeTab={activeTab}
        onSelectTab={selectTab}
        onFileClick={onFileClick}
        onToggleCollapse={() => setCollapsed((value) => !value)}
        rightSlot={rightSlot}
        canUseTab={canUseTab}
      />

     <div className={`wo-ribbon-body${collapsed ? ' collapsed' : ''}${['Insert', 'Review'].includes(activeTab) ? ' insert-active' : ''}`}>
        <RibbonPanel key={activeTab}>{children}</RibbonPanel>
      </div>

      <RibbonTooltip />
    </div>
  );
}

export default Ribbon;