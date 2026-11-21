import mongoose from 'mongoose';

export const FONT_IDS = ['', 'arial', 'times-new-roman', 'georgia', 'verdana'];
export const SIZE_IDS = [
  '', '8pt', '9pt', '10pt', '11pt', '12pt', '14pt',
  '16pt', '18pt', '20pt', '24pt', '28pt', '36pt',
];
export const SORT_IDS = ['modified', 'opened', 'created', 'nameAsc', 'nameDesc'];
export const PAPER_IDS = ['A3', 'A4', 'A5', 'Letter', 'Legal'];
export const ORIENTATION_IDS = ['portrait', 'landscape'];

// The same seven settings the Settings page already uses
const settingsSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    autoSave: { type: Boolean, default: true },
    defaultSort: { type: String, enum: SORT_IDS, default: 'modified' },
    editorFont: { type: String, enum: FONT_IDS, default: '' },
    editorFontSize: { type: String, enum: SIZE_IDS, default: '' },
    showTips: { type: Boolean, default: true },
    printPaper: { type: String, enum: PAPER_IDS, default: 'A4' },
    printOrientation: { type: String, enum: ORIENTATION_IDS, default: 'portrait' },
  },
  {
    toJSON: {
      transform(doc, ret) {
        return {
          autoSave: ret.autoSave,
          defaultSort: ret.defaultSort,
          editorFont: ret.editorFont,
          editorFontSize: ret.editorFontSize,
          showTips: ret.showTips,
          printPaper: ret.printPaper,
          printOrientation: ret.printOrientation,
        };
      },
    },
  }
);

export default mongoose.model('Settings', settingsSchema);
