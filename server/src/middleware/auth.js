import User from '../models/User.js';
import { COOKIE_NAME, verifyToken } from '../utils/token.js';

// Put this in front of any route that needs a logged-in user.
// It sets req.user, so every query can be limited to that user.
export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies && req.cookies[COOKIE_NAME];
    if (!token) {
      return res.status(401).json({ message: 'Please log in to continue.' });
    }

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      return res.status(401).json({ message: 'Your session has expired. Please log in again.' });
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      return res
        .status(401)
        .json({ message: 'Your account could not be found. Please log in again.' });
    }

    // A login made before the last password change is no longer valid
    if (
      user.passwordChangedAt &&
      payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)
    ) {
      return res
        .status(401)
        .json({ message: 'Your password was changed. Please log in again.' });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}
