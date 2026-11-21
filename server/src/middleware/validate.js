const FIELD_NAMES = {
  fullName: 'your full name',
  email: 'your email address',
  password: 'your password',
  username: 'a username',
  currentPassword: 'your current password',
  newPassword: 'a new password',
  title: 'a title',
  content: 'the document content',
  documents: 'the documents to import',
  confirm: 'confirm',
};

// Checks req.body against a zod schema. On a problem it answers with 400
// and a short, friendly message.
export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});

    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue.path.length ? String(issue.path[0]) : 'request';
      const message =
        issue.code === 'invalid_type'
          ? `Please provide ${FIELD_NAMES[field] || field}.`
          : issue.message;
      return res.status(400).json({ message, field });
    }

    req.body = result.data; // cleaned values (trimmed, lowercase email)
    next();
  };
}
