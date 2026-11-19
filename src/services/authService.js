import { apiRequest } from './apiClient';

const SESSION_KEY = 'wordora_session';

// The signed-in user, or null for a guest.
// This is only a saved copy of the user's name and email so the screens can
// show it right away. The real login is the secure cookie held by the browser.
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

// Creates an account on the server and signs the user in
export async function registerUser({ fullName, email, password }) {
  const { user } = await apiRequest('/auth/register', {
    method: 'POST',
    body: { fullName, email, password },
  });
  setSession(user);
  return user;
}

// Signs in. "remember" keeps the login for 30 days.
export async function loginUser({ email, password, remember }) {
  const { user } = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password, remember: remember === true },
  });
  setSession(user);
  return user;
}

// Signs out on this screen right away, then tells the server to end the login
export async function logoutUser() {
  clearSession();
  try {
    await apiRequest('/auth/logout', { method: 'POST' });
  } catch {
    // The screen is already signed out. Nothing else to do.
  }
}

// Asks the server who is signed in and updates the saved copy.
// If the server says nobody is, the saved copy is removed.
// If the server cannot be reached, the saved copy is kept.
export async function refreshSession() {
  try {
    const { user } = await apiRequest('/auth/me');
    setSession(user);
    return user;
  } catch (error) {
    if (error.status === 401) clearSession();
    return getSession();
  }
}

// Local only until Stage 6, when this becomes a server request
export function updateProfile(changes) {
  const session = getSession();
  if (!session) return null;
  const next = { ...session, ...changes };
  setSession(next);
  return next;
}