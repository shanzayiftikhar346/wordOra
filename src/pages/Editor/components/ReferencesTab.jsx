import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup, RibbonCol } from '../ribbon/RibbonLayout';

// References tab: every control is shown but disabled for now (planned for Stage 6).
function ReferencesTab() {
  return (
    <>
      <RibbonGroup title="Table of Contents">
        <RibbonButton size="big" icon="toc" label="Table of Contents" disabled />
        <RibbonCol>
          <RibbonButton showLabel wide icon="toc" label="Custom Table of Contents" disabled />
          <RibbonButton showLabel wide icon="refresh" label="Update Table" disabled />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Footnotes">
        <RibbonButton size="big" icon="footnote" label="Insert Footnote" disabled />
        <RibbonCol>
          <RibbonButton showLabel wide icon="footnote" label="Insert Endnote" disabled />
          <RibbonButton showLabel wide icon="nextnote" label="Next Footnote" disabled />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Research">
        <RibbonButton size="big" icon="search" label="Researcher" disabled />
      </RibbonGroup>

      <RibbonGroup title="Citations & Bibliography">
        <RibbonButton size="big" icon="quote" label="Insert Citation" disabled />
        <RibbonCol>
          <RibbonButton showLabel wide icon="book" label="Manage Sources" disabled />
          <RibbonButton showLabel wide icon="biblio" label="Bibliography" disabled />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Captions">
        <RibbonButton size="big" icon="caption" label="Insert Caption" disabled />
        <RibbonCol>
          <RibbonButton showLabel wide icon="table" label="Table of Figures" disabled />
          <RibbonButton showLabel wide icon="crossref" label="Cross-reference" disabled />
        </RibbonCol>
      </RibbonGroup>
    </>
  );
}

export default ReferencesTab;
