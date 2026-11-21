import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    username: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 20,
      match: /^[A-Za-z0-9_]+$/,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    // select: false means the password hash is never loaded unless we ask for it
    passwordHash: { type: String, required: true, select: false },

    // When the password last changed. Logins made before this moment stop working.
    passwordChangedAt: { type: Date },

    // Forgot password: we store only a hash of the reset token, never the token itself
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
  },
  {
    timestamps: true, // adds createdAt and updatedAt
    toJSON: {
      // What the browser receives: id instead of _id, and no secrets
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.passwordChangedAt;
        delete ret.resetTokenHash;
        delete ret.resetTokenExpires;
        return ret;
      },
    },
  }
);

// Usernames are unique ignoring capital letters (Sara and sara count as the same)
userSchema.index({ username: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export default mongoose.model('User', userSchema);
