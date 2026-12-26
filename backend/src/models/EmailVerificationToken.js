import mongoose from 'mongoose';

function transformVerificationToken(_doc, ret) {
  delete ret.tokenHash;
  delete ret.__v;
  return ret;
}

const emailVerificationTokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    tokenHash: {
      type: String,
      required: [true, 'Token hash is required'],
      unique: true,
      select: false,
      match: [/^[a-f0-9]{64}$/i, 'tokenHash must be a 64-character SHA-256 hex digest'],
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiration date is required'],
    },
    usedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: transformVerificationToken },
    toObject: { transform: transformVerificationToken },
  }
);

emailVerificationTokenSchema.index({ user: 1, usedAt: 1 });
emailVerificationTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

emailVerificationTokenSchema.methods.isCurrentlyUsable = function isCurrentlyUsable(
  now = new Date()
) {
  return !this.usedAt && this.expiresAt > now;
};

export const EmailVerificationToken =
  mongoose.models.EmailVerificationToken ||
  mongoose.model('EmailVerificationToken', emailVerificationTokenSchema);
export default EmailVerificationToken;
