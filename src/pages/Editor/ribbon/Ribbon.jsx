import { useState } from 'react';
import './Ribbon.css';
import RibbonTabs from './RibbonTabs';
import RibbonTooltip from './RibbonTooltip';
import { RibbonPanel } from './RibbonLayout';

// The whole ribbon: tab bar + the panel of the selected tab.
// The tab's own content (HomeTab, InsertTab, ...) is passed in as children.
function Ribbon({ tabs, activeTab, onSelectTab, onFileClick, rightSlot, children }) {
  const [collapsed, setCollapsed] = useState(false);

  const selectTab = (tab) => {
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
      />

      <div className={`wo-ribbon-body${collapsed ? ' collapsed' : ''}`}>
        <RibbonPanel key={activeTab}>{children}</RibbonPanel>
      </div>

      <RibbonTooltip />
    </div>
  );
}

export default Ribbon;