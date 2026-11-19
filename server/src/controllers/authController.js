import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../models/User.js';
import { signToken, setAuthCookie, clearAuthCookie } from '../utils/token.js';

const HASH_COST = 12;
const IGNORE_CASE = { locale: 'en', strength: 2 };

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

    // Stage 3 will create the Welcome document here.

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