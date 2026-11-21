const OBJECT_ID = /^[a-f\d]{24}$/i;

// Stops requests with an impossible id before they reach the database.
// A bad id is answered like a missing document.
export function validateId(...names) {
  return (req, res, next) => {
    for (const name of names) {
      if (!OBJECT_ID.test(req.params[name] || '')) {
        return res
          .status(404)
          .json({ message: name === 'versionId' ? 'Version not found.' : 'Document not found.' });
      }
    }
    next();
  };
}
