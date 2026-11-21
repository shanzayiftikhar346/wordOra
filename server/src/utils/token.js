import crypto from 'crypto';
import jwt from 'jsonwebtoken';

export const COOKIE_NAME = 'wordora_token';
const DAY_MS = 24 * 60 * 60 * 1000;

// "Remember me" makes the login last 30 days. Otherwise it lasts 1 day
// and the cookie disappears when the browser is closed.
export function signToken(userId, remember) {
  return jwt.sign({ sub: String(userId) }, process.env.JWT_SECRET, {
    expiresIn: remember ? '30d' : '1d',
  });
}

export function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

function cookieOptions() {
  return {
    httpOnly: true,   // JavaScript on the page cannot read this cookie
    sameSite: 'lax',  // not sent with requests started by other websites
    secure: process.env.NODE_ENV === 'production', // HTTPS only when deployed
    path: '/',
  };
}

export function setAuthCookie(res, token, remember) {
  const options = cookieOptions();
  if (remember) options.maxAge = 30 * DAY_MS;
  res.cookie(COOKIE_NAME, token, options);
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

// Used for password reset links: we store only this hash in the database
export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}
