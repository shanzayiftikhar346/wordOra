import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup } from '../ribbon/RibbonLayout';

// Design tab: every control is shown but disabled for now (planned for Stage 5).
function DesignTab() {
  return (
    <>
      <RibbonGroup title="Document Formatting">
        <RibbonButton size="big" icon="theme" label="Themes" disabled />
        <RibbonButton size="big" icon="palette" label="Colors" disabled />
        <RibbonButton size="big" icon="fonts" label="Fonts" disabled />
        <RibbonButton size="big" icon="parspacing" label="Paragraph Spacing" disabled />
      </RibbonGroup>

      <RibbonGroup title="Page Background">
        <RibbonButton size="big" icon="watermark" label="Watermark" disabled />
        <RibbonButton size="big" icon="fill" label="Page Color" disabled />
        <RibbonButton size="big" icon="pageborder" label="Page Borders" disabled />
      </RibbonGroup>
    </>
  );
}

export default DesignTab;
