import { clearSession } from './sessionStore';

// One place that talks to the WordOra backend.
// Every request goes to /api/... (Vite forwards it to the server on port 5001).
// The login cookie is sent automatically by the browser.

export class ApiError extends Error {
  constructor(message, status = 0, field = '', data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // 0 means the server could not be reached
    this.field = field;
    this.code = (data && data.code) || ''; // for example "conflict"
    this.data = data;
  }
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const options = { method, credentials: 'same-origin', headers: {} };

  // The server only accepts JSON for requests that change data
  if (method !== 'GET') {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body === undefined ? {} : body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError(
      'Could not reach the WordOra server. Please check that it is running and try again.'
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // the server sent something that is not JSON
  }

  if (!response.ok) {
    // The login ended (for example the cookie expired). Everything except the
    // login screens themselves goes back to the login page.
    if (response.status === 401 && !path.startsWith('/auth/')) {
      clearSession();
      window.dispatchEvent(new Event('wordora:session-expired'));
    }

    const message =
      (data && data.message) ||
      (response.status >= 500
        ? 'The server had a problem. Please try again.'
        : 'Something went wrong. Please try again.');
    throw new ApiError(message, response.status, (data && data.field) || '', data);
  }

  return data;
}
