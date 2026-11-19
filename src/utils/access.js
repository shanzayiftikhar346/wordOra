import { getSession } from '../services/authService';

// Guests can only use these ribbon tabs
const GUEST_TABS = ['Home'];

// true when someone is signed in
export function isSignedIn() {
  return getSession() !== null;
}

// Signed-in users can use every tab (including File). Guests only get Home.
export function canUseTab(tab) {
  return isSignedIn() || GUEST_TABS.includes(tab);
}