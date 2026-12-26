import mongoose from 'mongoose';
import { SHARE_PERMISSIONS } from '../constants/domain.js';

function transformBoardShare(_doc, ret) {
  delete ret.tokenHash;
  delete ret.passwordHash;
  delete ret.__v;
  return ret;
}

const boardShareSchema = new mongoose.Schema(
  {
    board: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisionBoard',
      required: [true, 'Board reference is required'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner reference is required'],
    },
    // Only a SHA-256 hex digest is persisted; raw share tokens must never be stored in MongoDB.
    tokenHash: {
      type: String,
      required: [true, 'Token hash is required'],
      unique: true,
      select: false,
      match: [/^[a-f0-9]{64}$/i, 'tokenHash must be a 64-character SHA-256 hex digest'],
    },
    permission: {
      type: String,
      enum: SHARE_PERMISSIONS,
      default: 'read-only',
    },
    accessMode: {
      type: String,
      enum: ['unlisted', 'public'],
      default: 'unlisted',
      required: true,
    },
    label: { type: String, trim: true, maxlength: 120, default: '' },
    passwordHash: { type: String, select: false, default: null },
    expiresAt: {
      type: Date,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: transformBoardShare },
    toObject: { transform: transformBoardShare },
  }
);

boardShareSchema.index({ board: 1, isActive: 1 });
boardShareSchema.index({ owner: 1, board: 1, createdAt: -1 });
// TTL cleans up expired documents eventually; authorization always checks expiresAt independently.
boardShareSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

boardShareSchema.methods.isCurrentlyValid = function isCurrentlyValid(now = new Date()) {
  if (!this.isActive || this.revokedAt) return false;
  if (this.expiresAt && this.expiresAt <= now) return false;
  return true;
};

export const BoardShare =
  mongoose.models.BoardShare || mongoose.model('BoardShare', boardShareSchema);
export default BoardShare;
