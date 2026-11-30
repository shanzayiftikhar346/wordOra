// setupTabFeatures.js — hooks the Layout / Mailings / Review features into the editor as soon as
// it exists (called once from Editor.jsx). This matters for features that must work no matter
// which ribbon tab is open: read-only protection, spell-check language, merge-field preview.
import { setupLayoutFeatures } from './layoutFeatures';
import { setupMailingFeatures } from './mailingFeatures';
import { setupReviewFeatures } from './reviewFeatures';
import { setupObjectTools } from '../objectTools/objectTools';

export function setupTabFeatures(quill) {
  if (!quill) return;
  setupLayoutFeatures(quill);
  setupMailingFeatures(quill);
  setupReviewFeatures(quill);
  setupObjectTools(quill); // picture / table / spreadsheet resize + move, Ctrl+click links
}
