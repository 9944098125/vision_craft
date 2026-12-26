import mongoose from 'mongoose';

function transformSession(_doc, ret) {
  delete ret.tokenHash;
  delete ret.replacedByHash;
  delete ret.__v;
  return ret;
}

const refreshSessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    familyId: {
      type: String,
      required: [true, 'Token family id is required'],
      trim: true,
      maxlength: 120,
    },
    // Only SHA-256 hex digest is persisted; raw refresh tokens are never stored.
    tokenHash: {
      type: String,
      required: [true, 'Token hash is required'],
      unique: true,
      select: false,
      match: [/^[a-f0-9]{64}$/i, 'tokenHash must be a 64-character SHA-256 hex digest'],
    },
    replacedByHash: {
      type: String,
      select: false,
      default: null,
    },
    rememberMe: {
      type: Boolean,
      default: false,
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiration date is required'],
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revocationReason: {
      type: String,
      trim: true,
      maxlength: 80,
      default: null,
    },
    userAgent: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    ipAddress: {
      type: String,
      trim: true,
      maxlength: 64,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: { transform: transformSession },
    toObject: { transform: transformSession },
  }
);

refreshSessionSchema.index({ user: 1, revokedAt: 1 });
refreshSessionSchema.index({ user: 1, familyId: 1, revokedAt: 1 });
refreshSessionSchema.index({ familyId: 1 });
// TTL cleans up expired sessions; refresh authorization always checks expiresAt independently.
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

refreshSessionSchema.methods.isCurrentlyActive = function isCurrentlyActive(now = new Date()) {
  return !this.revokedAt && this.expiresAt > now;
};

export const RefreshSession =
  mongoose.models.RefreshSession || mongoose.model('RefreshSession', refreshSessionSchema);
export default RefreshSession;
