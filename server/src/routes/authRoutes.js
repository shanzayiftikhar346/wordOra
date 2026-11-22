import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { catchAsync } from '../utils/catchAsync.js';
import {
  register,
  login,
  logout,
  me,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  deleteAccount,
} from '../controllers/authController.js';

const router = Router();

// Slows down password guessing: 30 attempts per 15 minutes from one address.
// While developing, the limit is higher so that testing is not blocked.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'production' ? 30 : 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
  validate: { xForwardedForHeader: false },
});

const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be at most 72 characters.');

const fullNameRule = z
  .string()
  .trim()
  .min(2, 'Please enter your full name (at least 2 characters).')
  .max(80, 'Your name can be at most 80 characters.');

const usernameRule = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_]{3,20}$/, 'Username must be 3–20 letters, numbers or underscores.');

const registerSchema = z.object({
  fullName: fullNameRule,
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  password: passwordRule,
  username: usernameRule.optional(),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Please enter your email address.'),
  password: z.string().min(1, 'Please enter your password.'),
  remember: z.boolean().optional(),
});

const profileSchema = z
  .object({
    fullName: fullNameRule.optional(),
    username: usernameRule.optional(),
  })
  .refine((value) => value.fullName !== undefined || value.username !== undefined, {
    message: 'Please send a full name or a username to update.',
  });

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Please enter your current password.'),
  newPassword: passwordRule,
});

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
});

const resetSchema = z.object({
  password: passwordRule,
});

const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Please enter your password.'),
});

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/logout', logout);
router.get('/me', requireAuth, me);

router.patch('/profile', requireAuth, validate(profileSchema), catchAsync(updateProfile));
router.patch(
  '/password',
  requireAuth,
  authLimiter,
  validate(changePasswordSchema),
  catchAsync(changePassword)
);

router.post('/forgot-password', authLimiter, validate(forgotSchema), catchAsync(forgotPassword));
router.post(
  '/reset-password/:token',
  authLimiter,
  validate(resetSchema),
  catchAsync(resetPassword)
);

router.delete(
  '/account',
  requireAuth,
  authLimiter,
  validate(deleteAccountSchema),
  catchAsync(deleteAccount)
);

export default router;
