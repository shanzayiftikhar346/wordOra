import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { catchAsync } from '../utils/catchAsync.js';
import { getSharedDocument } from '../controllers/shareController.js';

const router = Router();

// Public route (no login), so it is limited: 60 requests per minute per address
const sharedLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many requests. Please wait a moment and try again.' },
  validate: { xForwardedForHeader: false },
});

router.get('/:token', sharedLimiter, catchAsync(getSharedDocument));

export default router;
