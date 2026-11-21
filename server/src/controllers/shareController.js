import crypto from 'crypto';
import Document from '../models/Document.js';
import User from '../models/User.js';
import { sanitizeContent } from '../utils/sanitize.js';

const notFound = (res) => res.status(404).json({ message: 'Document not found.' });

function linkFor(token) {
  const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  return `${origin}/shared/${token}`;
}

// POST /api/documents/:id/share   body: { regenerate?: true }
// Makes a read-only link. Calling it again returns the same link,
// unless { "regenerate": true } is sent (that stops the old link working).
export async function createShareLink(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id }).select(
    '+shareToken'
  );
  if (!document) return notFound(res);

  if (document.trashed) {
    return res.status(409).json({ message: 'A document in the trash cannot be shared.' });
  }

  if (!document.shareToken || req.body.regenerate === true) {
    document.shareToken = crypto.randomBytes(24).toString('base64url');
    document.sharedAt = new Date();
    await document.save();
  }

  res.json({
    shared: true,
    shareToken: document.shareToken,
    sharedAt: document.sharedAt,
    url: linkFor(document.shareToken),
  });
}

// DELETE /api/documents/:id/share   (turns the link off)
export async function removeShareLink(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id }).select(
    '+shareToken'
  );
  if (!document) return notFound(res);

  document.shareToken = undefined;
  document.sharedAt = undefined;
  await document.save();

  res.json({ shared: false });
}

// GET /api/shared/:token   (public: no login needed, read only)
export async function getSharedDocument(req, res) {
  const { token } = req.params;
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) {
    return res.status(404).json({ message: 'This link is not valid.' });
  }

  const document = await Document.findOne({ shareToken: token, trashed: false });
  if (!document) {
    return res.status(404).json({ message: 'This link is not valid or was turned off.' });
  }

  const owner = await User.findById(document.owner).select('fullName');

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.json({
    document: {
      title: document.title,
      content: sanitizeContent(document.content),
      modifiedAt: document.modifiedAt,
      ownerName: owner ? owner.fullName : '',
    },
  });
}
