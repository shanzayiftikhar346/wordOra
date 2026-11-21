import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { catchAsync } from '../utils/catchAsync.js';
import {
  FONT_IDS,
  SIZE_IDS,
  SORT_IDS,
  PAPER_IDS,
  ORIENTATION_IDS,
} from '../models/Settings.js';
import { getSettings, updateSettings } from '../controllers/settingsController.js';

const router = Router();

router.use(requireAuth);

// Send only the settings that changed. Unknown keys are ignored.
const settingsSchema = z.object({
  autoSave: z.boolean().optional(),
  defaultSort: z.enum(SORT_IDS).optional(),
  editorFont: z.enum(FONT_IDS).optional(),
  editorFontSize: z.enum(SIZE_IDS).optional(),
  showTips: z.boolean().optional(),
  printPaper: z.enum(PAPER_IDS).optional(),
  printOrientation: z.enum(ORIENTATION_IDS).optional(),
});

router.get('/', catchAsync(getSettings));
router.patch('/', validate(settingsSchema), catchAsync(updateSettings));

export default router;
