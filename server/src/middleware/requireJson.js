// Security: every request that changes data must be sent as JSON.
// A web form on another website cannot send this content type without
// the browser asking permission first, so this blocks a type of attack
// called CSRF. Together with SameSite=Lax cookies (added in Stage 1),
// this keeps your login safe.
const CHANGING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

export function requireJson(req, res, next) {
  if (CHANGING_METHODS.includes(req.method)) {
    const type = (req.headers['content-type'] || '').toLowerCase();
    if (!type.startsWith('application/json')) {
      return res
        .status(415)
        .json({ message: 'Requests must be sent as JSON (Content-Type: application/json).' });
    }
  }
  next();
}
