import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup, RibbonCol } from '../ribbon/RibbonLayout';

// Mailings tab: every control is shown but disabled (mail merge needs a data and backend system that does not exist yet; Stage 6).
function MailingsTab() {
  return (
    <>
      <RibbonGroup title="Create">
        <RibbonButton size="big" icon="envelope" label="Envelopes" disabled />
        <RibbonButton size="big" icon="labels" label="Labels" disabled />
      </RibbonGroup>

      <RibbonGroup title="Start Mail Merge">
        <RibbonButton size="big" icon="mailmerge" label="Start Mail Merge" disabled />
        <RibbonCol>
          <RibbonButton showLabel wide icon="users" label="Select Recipients" disabled />
          <RibbonButton showLabel wide icon="editlist" label="Edit Recipient List" disabled />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Write & Insert Fields">
        <RibbonButton size="big" icon="mergefield" label="Insert Merge Field" disabled />
        <RibbonCol>
          <RibbonButton showLabel wide icon="addressblock" label="Address Block" disabled />
          <RibbonButton showLabel wide icon="greeting" label="Greeting Line" disabled />
          <RibbonButton showLabel wide icon="rules" label="Rules" disabled />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Preview Results">
        <RibbonButton size="big" icon="eye" label="Preview Results" disabled />
        <RibbonCol>
          <RibbonButton showLabel wide icon="chevleft" label="Previous Record" disabled />
          <RibbonButton showLabel wide icon="chevright" label="Next Record" disabled />
          <RibbonButton showLabel wide icon="search" label="Find Recipient" disabled />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Finish">
        <RibbonButton size="big" icon="finish" label="Finish & Merge" disabled />
      </RibbonGroup>
    </>
  );
}

export default MailingsTab;
