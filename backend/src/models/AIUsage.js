import mongoose from 'mongoose';
import { AI_OPERATIONS, AI_USAGE_STATUSES } from '../constants/domain.js';

const aiMetadataSchema = new mongoose.Schema(
  {
    boardId: { type: mongoose.Schema.Types.ObjectId, ref: 'VisionBoard', default: null },
    requestId: { type: String, trim: true, maxlength: 120, default: null },
    latencyMs: { type: Number, min: 0, max: 600000, default: null },
    errorCode: { type: String, trim: true, maxlength: 64, default: null },
  },
  { _id: false }
);

const aiUsageSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    provider: {
      type: String,
      required: [true, 'AI provider is required'],
      trim: true,
      maxlength: 64,
    },
    operation: {
      type: String,
      required: [true, 'AI operation is required'],
      enum: AI_OPERATIONS,
    },
    model: {
      type: String,
      required: [true, 'AI model is required'],
      trim: true,
      maxlength: 120,
    },
    status: {
      type: String,
      required: [true, 'AI usage status is required'],
      enum: AI_USAGE_STATUSES,
      default: 'success',
    },
    inputTokens: {
      type: Number,
      min: 0,
      default: 0,
    },
    outputTokens: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalTokens: {
      type: Number,
      min: 0,
      default: 0,
    },
    imageCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    estimatedCost: {
      type: Number,
      min: 0,
      default: 0,
    },
    metadata: {
      type: aiMetadataSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

aiUsageSchema.index({ user: 1, createdAt: -1 });
aiUsageSchema.index({ user: 1, operation: 1 });

export const AIUsage = mongoose.models.AIUsage || mongoose.model('AIUsage', aiUsageSchema);
export default AIUsage;
