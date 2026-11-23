import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { validateId } from '../middleware/validateId.js';
import { catchAsync } from '../utils/catchAsync.js';
import { PAPER_IDS, ORIENTATION_IDS } from '../models/Settings.js';
import {
  listDocuments,
  createDocument,
  importDocuments,
  getDocument,
  updateTitle,
  saveContent,
  markOpened,
  updatePage,
  setStarred,
  moveToTrash,
  restoreDocument,
  deleteForever,
  emptyTrash,
  deleteAllDocuments,
  duplicateDocument,
  exportAll,
} from '../controllers/documentController.js';
import { listVersions, getVersion, restoreVersion } from '../controllers/versionController.js';
import { createShareLink, removeShareLink } from '../controllers/shareController.js';

const router = Router();

// Everything here needs a logged-in user
router.use(requireAuth);

// ---------- rules for the data we accept ----------
const MAX_CONTENT = 3_000_000; // characters in one document

const titleRule = z.string().max(200, 'A title can be at most 200 characters.');
const contentRule = z.string().max(MAX_CONTENT, 'This document is too large to save.');
const typeRule = z.string().trim().max(40, 'The document type is too long.');
const dateRule = z.string().max(40);

const SCALES = [50, 75, 90, 100, 125, 150];

const pageFields = {
  paper: z.enum(PAPER_IDS).optional(),
  orientation: z.enum(ORIENTATION_IDS).optional(),
  margin: z.enum(['narrow', 'normal', 'wide']).optional(),
  scale: z
    .number()
    .refine((value) => SCALES.includes(value), 'Scale must be 50, 75, 90, 100, 125 or 150.')
    .optional(),
};

const createSchema = z.object({
  title: titleRule.optional(),
  type: typeRule.optional(),
  content: contentRule.optional(),
});

const importSchema = z.object({
  documents: z
    .array(
      z.object({
        title: titleRule.optional(),
        type: typeRule.optional(),
        content: contentRule.optional(),
        starred: z.boolean().optional(),
        trashed: z.boolean().optional(),
        createdAt: dateRule.optional(),
        modifiedAt: dateRule.optional(),
        openedAt: dateRule.optional(),
        page: z.object(pageFields).optional(),
      })
    )
    .min(1, 'Please send at least one document.')
    .max(100, 'You can import at most 100 documents at a time.'),
});

const titleSchema = z.object({ title: titleRule });

const contentSchema = z.object({
  content: contentRule,
  title: titleRule.optional(),
  autosave: z.boolean().optional(),
  baseModifiedAt: dateRule.optional(),
  force: z.boolean().optional(),
});

const pageSchema = z
  .object(pageFields)
  .refine(
    (value) => Object.values(value).some((setting) => setting !== undefined),
    'Please send at least one page setting.'
  );

const starSchema = z.object({ starred: z.boolean().optional() });

const duplicateSchema = z.object({
  title: titleRule.optional(),
  content: contentRule.optional(),
});

const deleteAllSchema = z.object({
  confirm: z
    .boolean()
    .refine((value) => value === true, 'Send {"confirm": true} to delete all your documents.'),
});

const shareSchema = z.object({ regenerate: z.boolean().optional() });

// ---------- routes without an id (these must come first) ----------
router.get('/', catchAsync(listDocuments));
router.post('/', validate(createSchema), catchAsync(createDocument));
router.post('/import', validate(importSchema), catchAsync(importDocuments));
router.get('/export/all', catchAsync(exportAll));
router.delete('/trash', catchAsync(emptyTrash));
router.delete('/all', validate(deleteAllSchema), catchAsync(deleteAllDocuments));

// ---------- routes for one document ----------
router.get('/:id', validateId('id'), catchAsync(getDocument));
router.patch('/:id/title', validateId('id'), validate(titleSchema), catchAsync(updateTitle));
router.put('/:id/content', validateId('id'), validate(contentSchema), catchAsync(saveContent));
router.patch('/:id/opened', validateId('id'), catchAsync(markOpened));
router.patch('/:id/page', validateId('id'), validate(pageSchema), catchAsync(updatePage));
router.patch('/:id/star', validateId('id'), validate(starSchema), catchAsync(setStarred));
router.patch('/:id/trash', validateId('id'), catchAsync(moveToTrash));
router.patch('/:id/restore', validateId('id'), catchAsync(restoreDocument));
router.delete('/:id', validateId('id'), catchAsync(deleteForever));
router.post(
  '/:id/duplicate',
  validateId('id'),
  validate(duplicateSchema),
  catchAsync(duplicateDocument)
);

// ---------- history ----------
router.get('/:id/versions', validateId('id'), catchAsync(listVersions));
router.get('/:id/versions/:versionId', validateId('id', 'versionId'), catchAsync(getVersion));
router.post(
  '/:id/versions/:versionId/restore',
  validateId('id', 'versionId'),
  catchAsync(restoreVersion)
);

// ---------- sharing ----------
router.post('/:id/share', validateId('id'), validate(shareSchema), catchAsync(createShareLink));
router.delete('/:id/share', validateId('id'), catchAsync(removeShareLink));

export default router;
