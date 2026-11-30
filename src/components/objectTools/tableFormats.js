// tableFormats.js — saved row heights and column widths for Quill 2 tables.
// A table cell is a Quill block, so a block-level style attribute on it is stored in the
// document HTML (style="width: 120px") and read back again when the document is opened.
// Imported by Editor.jsx BEFORE the editor is created.
import Quill from 'quill';

const Parchment = Quill.import('parchment');

export const CellWidth = new Parchment.StyleAttributor('cellwidth', 'width', { scope: Parchment.Scope.BLOCK });
export const CellHeight = new Parchment.StyleAttributor('cellheight', 'height', { scope: Parchment.Scope.BLOCK });

Quill.register(CellWidth, true);
Quill.register(CellHeight, true);
