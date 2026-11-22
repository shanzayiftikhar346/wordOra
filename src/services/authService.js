import { apiRequest } from './apiClient';
import { getSession, setSession, clearSession } from './sessionStore';
import { loadSettings, resetSettings } from './settingsService';

// Other files import these from here
export { getSession, setSession, clearSession };

// Creates an account on the server and signs the user in
export async function registerUser({ fullName, email, password }) {
  const { user } = await apiRequest('/auth/register', {
    method: 'POST',
    body: { fullName, email, password },
  });
  setSession(user);
  await loadSettings();
  return user;
}

// Signs in. "remember" keeps the login for 30 days.
export async function loginUser({ email, password, remember }) {
  const { user } = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email, password, remember: remember === true },
  });
  setSession(user);
  await loadSettings();
  return user;
}

// Signs out on this screen right away, then tells the server to end the login
export async function logoutUser() {
  clearSession();
  resetSettings();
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
    await loadSettings();
    return user;
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      resetSettings();
    }
    return getSession();
  }
}

// Changes the full name and/or username on the server
export async function updateProfile(changes) {
  const { user } = await apiRequest('/auth/profile', { method: 'PATCH', body: changes });
  setSession(user);
  return user;
}

export async function changePassword({ currentPassword, newPassword }) {
  const data = await apiRequest('/auth/password', {
    method: 'PATCH',
    body: { currentPassword, newPassword },
  });
  if (data.user) setSession(data.user);
  return data.message;
}

// Deletes the account and every document in it
export async function deleteAccount(password) {
  await apiRequest('/auth/account', { method: 'DELETE', body: { password } });
  clearSession();
  resetSettings();
}

export async function forgotPassword(email) {
  const data = await apiRequest('/auth/forgot-password', { method: 'POST', body: { email } });
  return data.message;
}

export async function resetPassword(token, password) {
  const data = await apiRequest(`/auth/reset-password/${encodeURIComponent(token)}`, {
    method: 'POST',
    body: { password },
  });
  return data.message;
}
