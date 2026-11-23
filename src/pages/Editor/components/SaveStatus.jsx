import { Cloud, CloudOff, LoaderCircle, TriangleAlert, WifiOff, GitCompareArrows } from 'lucide-react';

// Small status indicator that sits next to the document title.
// It only describes what really happened: it never says "saved" unless the
// last save finished and nothing was typed since.
//
// state: 'saved' | 'unsaved' | 'saving'
function getSaveStatusView({ state, online, failed, conflict }) {
  if (conflict) {
    return { kind: 'conflict', Icon: GitCompareArrows, label: 'Conflict detected – Review changes', action: 'review' };
  }
  if (!online && (state !== 'saved' || failed)) {
    return { kind: 'offline', Icon: WifiOff, label: 'Offline – changes waiting to sync' };
  }
  if (failed) {
    return { kind: 'failed', Icon: TriangleAlert, label: 'Unable to save – Retry', action: 'retry', detail: failed };
  }
  if (state === 'saving') {
    return { kind: 'saving', Icon: LoaderCircle, label: 'Saving…' };
  }
  if (state === 'unsaved') {
    return { kind: 'unsaved', Icon: CloudOff, label: 'Unsaved changes' };
  }
  return { kind: 'saved', Icon: Cloud, label: 'All changes saved' };
}

function SaveStatus({ state, online, failed, conflict, onRetry, onReview }) {
  const view = getSaveStatusView({ state, online, failed, conflict });
  const { Icon } = view;

  const content = (
    <>
      <Icon size={15} className={view.kind === 'saving' ? 'save-status-spin' : undefined} aria-hidden="true" />
      <span className="save-status-text">{view.label}</span>
    </>
  );

  if (view.action) {
    return (
      <button
        type="button"
        className={`save-status ${view.kind} save-status-action`}
        onClick={view.action === 'retry' ? onRetry : onReview}
        title={view.detail || view.label}
      >
        {content}
      </button>
    );
  }

  return (
    <span className={`save-status ${view.kind}`} role="status" aria-live="polite">
      {content}
    </span>
  );
}

export default SaveStatus;
