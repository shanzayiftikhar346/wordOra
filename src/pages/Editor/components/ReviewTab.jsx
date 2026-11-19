import RibbonButton from '../ribbon/RibbonButton';
import { RibbonGroup, RibbonCol } from '../ribbon/RibbonLayout';

// Review tab: every control is shown but disabled for now. Word Count and more come in Stage 4.
function ReviewTab() {
  return (
    <>
      <RibbonGroup title="Proofing">
        <RibbonButton size="big" icon="spell" label="Spelling & Grammar" disabled />
        <RibbonCol>
          <RibbonButton showLabel wide icon="wordcount" label="Word Count" disabled />
          <RibbonButton showLabel wide icon="thesaurus" label="Thesaurus" disabled />
        </RibbonCol>
        <RibbonCol>
          <RibbonButton showLabel wide icon="translate" label="Translate" disabled />
          <RibbonButton showLabel wide icon="globe" label="Set Proofing Language" disabled />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Comments">
        <RibbonButton size="big" icon="newcomment" label="New Comment" disabled />
        <RibbonCol>
          <RibbonButton showLabel wide icon="delcomment" label="Delete" disabled />
          <RibbonButton showLabel wide icon="chevleft" label="Previous" disabled />
          <RibbonButton showLabel wide icon="chevright" label="Next" disabled />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Tracking">
        <RibbonButton size="big" icon="track" label="Track Changes" disabled />
        <RibbonCol>
          <RibbonButton showLabel wide icon="accept" label="Accept" disabled />
          <RibbonButton showLabel wide icon="reject" label="Reject" disabled />
        </RibbonCol>
        <RibbonCol>
          <RibbonButton showLabel wide icon="chevleft" label="Previous Change" disabled />
          <RibbonButton showLabel wide icon="chevright" label="Next Change" disabled />
        </RibbonCol>
      </RibbonGroup>

      <RibbonGroup title="Compare">
        <RibbonButton size="big" icon="compare" label="Compare Documents" disabled />
      </RibbonGroup>

      <RibbonGroup title="Protect">
        <RibbonButton size="big" icon="lock" label="Restrict Editing" disabled />
        <RibbonButton size="big" icon="shield" label="Protect Document" disabled />
      </RibbonGroup>
    </>
  );
}

export default ReviewTab;
