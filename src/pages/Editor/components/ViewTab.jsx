import RibbonButton, { RibbonCheck } from '../ribbon/RibbonButton';
import { RibbonGroup, RibbonCol } from '../ribbon/RibbonLayout';

// Zoom presets in the Zoom menu (the document zoom is limited to 50% - 200%)
const ZOOM_PRESETS = [50, 75, 100, 125, 150, 200];

// View tab. Zoom is connected to the existing zoom state of the editor.
// Everything else is shown but disabled for now (Stage 4).
function ViewTab({ zoom, setZoom, changeZoom }) {
  return (
    <>
      {/* VIEWS */}
      <RibbonGroup title="Views">
        <RibbonButton size="big" icon="book" label="Read Mode" disabled />
        <RibbonButton size="big" icon="print" label="Print Layout" tip="Print Layout (current view)" toggle active />
        <RibbonButton size="big" icon="web" label="Web Layout" disabled />
      </RibbonGroup>

      {/* SHOW */}
      <RibbonGroup title="Show">
        <RibbonCol>
          <RibbonCheck label="Ruler" disabled />
          <RibbonCheck label="Gridlines" disabled />
          <RibbonCheck label="Navigation Pane" disabled />
        </RibbonCol>
      </RibbonGroup>

      {/* ZOOM */}
      <RibbonGroup title="Zoom">
        <RibbonButton
          size="big"
          icon="zoomin"
          label="Zoom"
          tip={`Zoom (${zoom}%)`}
          menu={() => ZOOM_PRESETS.map((percent) => ({
            label: `${percent}%`,
            checked: zoom === percent,
            action: () => setZoom(percent)
          }))}
        />
        <RibbonButton size="big" icon="zoom100" label="100%" tip="Zoom to 100%" onClick={() => setZoom(100)} />
        <RibbonCol>
          <RibbonButton showLabel wide icon="zoomin" label="Zoom In" tip="Zoom In" onClick={() => changeZoom(10)} />
          <RibbonButton showLabel wide icon="zoomout" label="Zoom Out" tip="Zoom Out" onClick={() => changeZoom(-10)} />
        </RibbonCol>
        <RibbonCol>
          <RibbonButton showLabel wide icon="onepage" label="One Page" disabled />
          <RibbonButton showLabel wide icon="multipage" label="Multiple Pages" disabled />
          <RibbonButton showLabel wide icon="pagewidth" label="Page Width" disabled />
        </RibbonCol>
      </RibbonGroup>

      {/* WINDOW */}
      <RibbonGroup title="Window">
        <RibbonCol>
          <RibbonButton showLabel wide icon="newwindow" label="New Window" disabled />
          <RibbonButton showLabel wide icon="grid2" label="Arrange All" disabled />
          <RibbonButton showLabel wide icon="split" label="Split" disabled />
        </RibbonCol>
        <RibbonButton size="big" icon="replace" label="Switch Windows" disabled />
      </RibbonGroup>
    </>
  );
}

export default ViewTab;
