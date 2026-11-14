const SESSION_KEY = 'wordora_session';

// The signed-in user, or null. The backend login will call setSession().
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

// Local only for now. When the backend exists, this becomes an API call.
export function updateProfile(changes) {
  const session = getSession();
  if (!session) return null;
  const next = { ...session, ...changes };
  setSession(next);
  return next;
}