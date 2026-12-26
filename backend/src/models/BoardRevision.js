import mongoose from 'mongoose';
import { REVISION_SOURCES } from '../constants/domain.js';

/**
 * Immutable server-side snapshot of a VisionBoard's structured editor document.
 * Stores canvasSettings, designSettings, and elements (never flattened screenshots).
 * Enforces per-board retention (`MAX_REVISIONS_PER_BOARD`) without touching the active board.
 */
const boardRevisionSchema = new mongoose.Schema(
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
    revisionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    documentVersion: {
      type: Number,
      required: true,
      min: 1,
    },
    source: {
      type: String,
      enum: REVISION_SOURCES,
      default: 'manual_save',
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 240,
      default: '',
    },
    elementCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    documentHash: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
    },
    snapshot: {
      canvasSettings: { type: mongoose.Schema.Types.Mixed, required: true },
      designSettings: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
      elements: { type: [mongoose.Schema.Types.Mixed], default: [] },
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        delete ret.documentHash;
        return ret;
      },
    },
  }
);

boardRevisionSchema.index({ board: 1, revisionNumber: -1 }, { unique: true });
boardRevisionSchema.index({ owner: 1, board: 1, createdAt: -1 });

export const BoardRevision =
  mongoose.models.BoardRevision || mongoose.model('BoardRevision', boardRevisionSchema);
export default BoardRevision;
