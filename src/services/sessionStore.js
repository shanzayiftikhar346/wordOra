// The signed-in user, or null for a guest.
// This is only a saved copy of the user's name and email so the screens can
// show it right away. The real login is the secure cookie held by the browser.
const SESSION_KEY = 'wordora_session';

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setSession(user) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}
