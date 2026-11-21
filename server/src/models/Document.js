import mongoose from 'mongoose';

// Print page setup of one document (same values the Print page uses)
const pageSchema = new mongoose.Schema(
  {
    paper: { type: String, enum: ['A3', 'A4', 'A5', 'Letter', 'Legal'] },
    orientation: { type: String, enum: ['portrait', 'landscape'] },
    margin: { type: String, enum: ['narrow', 'normal', 'wide'] },
    scale: { type: Number, enum: [50, 75, 90, 100, 125, 150] },
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    // Every document belongs to exactly one user
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    title: { type: String, trim: true, maxlength: 200, default: 'Untitled document' },
    type: { type: String, trim: true, maxlength: 40, default: 'Document' },
    content: { type: String, default: '' }, // cleaned HTML from the editor

    starred: { type: Boolean, default: false },
    trashed: { type: Boolean, default: false },
    trashedAt: { type: Date },

    page: { type: pageSchema }, // stays empty until the user changes the print setup

    openedAt: { type: Date, default: Date.now },
    modifiedAt: { type: Date, default: Date.now },

    // Read-only share link (Stage 9). The token is never loaded unless asked for.
    shareToken: { type: String, select: false },
    sharedAt: { type: Date },
  },
  {
    // createdAt only. modifiedAt is set by us, so opening a document or
    // changing its print setup does not change "last modified".
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        ret.shared = Boolean(ret.sharedAt);
        delete ret._id;
        delete ret.__v;
        delete ret.owner;
        return ret;
      },
    },
  }
);

documentSchema.index({ owner: 1, trashed: 1, modifiedAt: -1 });
documentSchema.index({ owner: 1, trashed: 1, openedAt: -1 });
documentSchema.index(
  { shareToken: 1 },
  { unique: true, partialFilterExpression: { shareToken: { $type: 'string' } } }
);

export default mongoose.model('Document', documentSchema);
