import { getPageSetup, paginate } from '../../utils/printPages';
import { normalizeDesign } from '../../components/pageDesign/pageDesign';

export const MAX_PAGES = 150;

export function buildSharedPages(html, design, page) {
  try {
    const pagination = paginate(html, getPageSetup({ page }), normalizeDesign(design));
    return pagination && pagination.pages.length ? pagination : null;
  } catch (error) {
    console.error('Could not lay out the shared document in pages', error);
    return null;
  }
}