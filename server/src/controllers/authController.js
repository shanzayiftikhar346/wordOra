import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../models/User.js';
import Document from '../models/Document.js';
import DocumentVersion from '../models/DocumentVersion.js';
import Settings from '../models/Settings.js';
import {
  signToken,
  setAuthCookie,
  clearAuthCookie,
  hashToken,
} from '../utils/token.js';
import { WELCOME_TITLE, WELCOME_HTML } from '../utils/welcomeTemplate.js';
import { sendPasswordResetEmail } from '../utils/email.js';

const HASH_COST = 12;
const IGNORE_CASE = { locale: 'en', strength: 2 };
const RESET_LINK_LIFETIME_MS = 60 * 60 * 1000; // 1 hour

// Used when the email does not exist, so a wrong email and a wrong password
// take the same time (attackers cannot tell them apart).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', HASH_COST);

// The Signup form has no username field, so we make one from the email
async function makeUsername(email) {
  let base = email.split('@')[0].replace(/[^A-Za-z0-9_]/g, '_').slice(0, 14);
  base = base.padEnd(3, '_');

  for (let i = 0; i < 10; i += 1) {
    const candidate = `${base}_${crypto.randomInt(1000, 10000)}`;
    const taken = await User.exists({ username: candidate }).collation(IGNORE_CASE);
    if (!taken) return candidate;
  }
  throw new Error('Could not create a unique username.');
}

export async function register(req, res, next) {
  try {
    const { fullName, email, password } = req.body;

    if (await User.exists({ email })) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    let username = req.body.username;
    if (username) {
      const taken = await User.exists({ username }).collation(IGNORE_CASE);
      if (taken) return res.status(409).json({ message: 'That username is already taken.' });
    } else {
      username = await makeUsername(email);
    }

    const passwordHash = await bcrypt.hash(password, HASH_COST);
    const user = await User.create({ fullName, username, email, passwordHash });

    // Every new account starts with one Welcome document.
    // If this fails the account is still created.
    try {
      await Document.create({
        owner: user._id,
        title: WELCOME_TITLE,
        type: 'Document',
        content: WELCOME_HTML,
      });
    } catch (error) {
      console.error('Could not create the Welcome document:', error.message);
    }

    setAuthCookie(res, signToken(user._id, false), false);
    res.status(201).json({ user });
  } catch (error) {
    if (error.code === 11000) {
      return res
        .status(409)
        .json({ message: 'An account with this email or username already exists.' });
    }
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const remember = req.body.remember === true;

    const user = await User.findOne({ email }).select('+passwordHash');
    const matches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

    if (!user || !matches) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    setAuthCookie(res, signToken(user._id, remember), remember);
    res.json({ user });
  } catch (error) {
    next(error);
  }
}

export function logout(req, res) {
  clearAuthCookie(res);
  res.json({ message: 'You have been logged out.' });
}

export function me(req, res) {
  res.json({ user: req.user });
}

// Change full name and/or username
export async function updateProfile(req, res, next) {
  try {
    const updates = {};
    const { fullName, username } = req.body;

    if (fullName !== undefined) updates.fullName = fullName;

    if (username !== undefined) {
      const taken = await User.exists({ username, _id: { $ne: req.user._id } }).collation(
        IGNORE_CASE
      );
      if (taken) {
        return res.status(409).json({ message: 'That username is already taken.', field: 'username' });
      }
      updates.username = username;
    }

    await User.updateOne({ _id: req.user._id }, { $set: updates }, { runValidators: true });

    const user = await User.findById(req.user._id);
    res.json({ user });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'That username is already taken.', field: 'username' });
    }
    next(error);
  }
}

// Change password (needs the current one). Other devices are signed out.
export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+passwordHash');
    const matches = await bcrypt.compare(currentPassword, user.passwordHash);

    if (!matches) {
      return res
        .status(400)
        .json({ message: 'Your current password is incorrect.', field: 'currentPassword' });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        message: 'Your new password must be different from the current one.',
        field: 'newPassword',
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, HASH_COST);
    const changedAt = new Date();
    await User.updateOne({ _id: user._id }, { $set: { passwordHash, passwordChangedAt: changedAt } });

    // Keep this device signed in with a fresh login
    setAuthCookie(res, signToken(user._id, false), false);
    res.json({
      message: 'Your password was changed. Other devices have been signed out.',
      user: await User.findById(user._id),
    });
  } catch (error) {
    next(error);
  }
}

// Forgot password. The answer is always the same, so nobody can use this form
// to find out which emails have an account.
export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });

    if (user) {
      const token = crypto.randomBytes(32).toString('hex');

      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            resetTokenHash: hashToken(token),
            resetTokenExpires: new Date(Date.now() + RESET_LINK_LIFETIME_MS),
          },
        }
      );

      const origin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
      await sendPasswordResetEmail(user, `${origin}/reset-password/${token}`);
    }

    res.json({
      message: 'If an account with that email exists, a password reset link has been sent.',
    });
  } catch (error) {
    next(error);
  }
}

// Set a new password with the link from the forgot-password email
export async function resetPassword(req, res, next) {
  try {
    const { password } = req.body;

    const user = await User.findOne({
      resetTokenHash: hashToken(req.params.token),
      resetTokenExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'This reset link is invalid or has expired.' });
    }

    const passwordHash = await bcrypt.hash(password, HASH_COST);

    // The link works only once, and every older login stops working
    await User.updateOne(
      { _id: user._id },
      {
        $set: { passwordHash, passwordChangedAt: new Date() },
        $unset: { resetTokenHash: 1, resetTokenExpires: 1 },
      }
    );

    res.json({ message: 'Your password was reset. You can now log in.' });
  } catch (error) {
    next(error);
  }
}

// Delete the account and EVERYTHING that belongs to it (needs the password)
export async function deleteAccount(req, res, next) {
  try {
    const { password } = req.body;

    const user = await User.findById(req.user._id).select('+passwordHash');
    const matches = await bcrypt.compare(password, user.passwordHash);

    if (!matches) {
      return res
        .status(400)
        .json({ message: 'Your password is incorrect.', field: 'password' });
    }

    await Promise.all([
      Document.deleteMany({ owner: user._id }),
      DocumentVersion.deleteMany({ owner: user._id }),
      Settings.deleteMany({ user: user._id }),
    ]);
    await User.deleteOne({ _id: user._id });

    clearAuthCookie(res);
    res.json({ message: 'Your account and all your documents were deleted.' });
  } catch (error) {
    next(error);
  }
}
