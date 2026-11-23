// Application notifications. Use notify('text') instead of window.alert().
// A <Toaster /> (mounted once in App.jsx) listens and shows the message.
// type: 'info' | 'success' | 'error'. If it is left out, messages that say
// something went wrong ("Could not ...", "failed") are shown as errors.
const EVENT = 'wordora:notify';

export function notify(message, type) {
  const text = String(message || '').trim();
  if (!text) return;

  const kind =
    type || (/could not|couldn't|can't|cannot|failed|unable|error/i.test(text) ? 'error' : 'info');

  window.dispatchEvent(new CustomEvent(EVENT, { detail: { text, kind } }));
}

export const NOTIFY_EVENT = EVENT;
