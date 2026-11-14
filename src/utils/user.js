import { getSession } from '../services/authService';

// The signed-in user if there is one, otherwise a guest
export function getCurrentUser() {
  const session = getSession();
  if (session) {
    return { ...session, name: session.fullName || session.username || 'User' };
  }
  try {
    const saved = JSON.parse(localStorage.getItem('wordora_user'));
    if (saved && saved.name) return saved;
  } catch {
    // ignore unreadable data
  }
  return { name: 'Guest' };
}