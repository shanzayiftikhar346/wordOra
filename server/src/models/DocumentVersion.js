import mongoose from 'mongoose';

// A saved copy of a document at one moment (File > History)
const versionSchema = new mongoose.Schema(
  {
    document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, default: '' },
    content: { type: String, default: '' },
    source: {
      type: String,
      enum: ['manual', 'autosave', 'before-restore'],
      default: 'manual',
    },
    size: { type: Number, default: 0 }, // number of characters
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.owner;
        delete ret.document;
        return ret;
      },
    },
  }
);

versionSchema.index({ document: 1, createdAt: -1 });

export default mongoose.model('DocumentVersion', versionSchema);
