import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup, RibbonCol } from '../ribbon/RibbonLayout';

// Layout tab: every control is shown but disabled. Page size and margins need pagination changes, so they wait for your approval (Stage 5).
function LayoutTab() {
  return (
    <>
      <RibbonGroup title="Page Setup">
        <RibbonButton size="big" icon="margins" label="Margins" disabled />
        <RibbonButton size="big" icon="orient" label="Orientation" disabled />
        <RibbonButton size="big" icon="paper" label="Size" tip="Page Size" disabled />
        <RibbonButton size="big" icon="columns" label="Columns" disabled />
      </RibbonGroup>

      <RibbonGroup title="Paragraph">
        <RibbonCol>
          <RibbonButton showLabel wide icon="indent" label="Indent Left" disabled />
          <RibbonButton showLabel wide icon="outdent" label="Indent Right" disabled />
        </RibbonCol>
        <RibbonCol>
          <RibbonButton showLabel wide icon="parspacing" label="Spacing Before" disabled />
          <RibbonButton showLabel wide icon="parspacing" label="Spacing After" disabled />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Arrange">
        <RibbonCol>
          <RibbonButton showLabel wide icon="position" label="Position" disabled />
          <RibbonButton showLabel wide icon="wrap" label="Wrap Text" disabled />
        </RibbonCol>
        <RibbonCol>
          <RibbonButton showLabel wide icon="bring" label="Bring Forward" disabled />
          <RibbonButton showLabel wide icon="send" label="Send Backward" disabled />
        </RibbonCol>
        <RibbonCol>
          <RibbonButton showLabel wide icon="alignobj" label="Align" disabled />
          <RibbonButton showLabel wide icon="groupobj" label="Group" disabled />
          <RibbonButton showLabel wide icon="rotate" label="Rotate" disabled />
        </RibbonCol>
      </RibbonGroup>
    </>
  );
}

export default LayoutTab;
