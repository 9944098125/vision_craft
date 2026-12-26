import mongoose from 'mongoose';

function transformResetToken(_doc, ret) {
  delete ret.tokenHash;
  delete ret.__v;
  return ret;
}

const passwordResetTokenSchema = new mongoose.Schema(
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
    toJSON: { transform: transformResetToken },
    toObject: { transform: transformResetToken },
  }
);

passwordResetTokenSchema.index({ user: 1, usedAt: 1 });
passwordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

passwordResetTokenSchema.methods.isCurrentlyUsable = function isCurrentlyUsable(now = new Date()) {
  return !this.usedAt && this.expiresAt > now;
};

export const PasswordResetToken =
  mongoose.models.PasswordResetToken ||
  mongoose.model('PasswordResetToken', passwordResetTokenSchema);
export default PasswordResetToken;
