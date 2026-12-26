import mongoose from 'mongoose';
import { AI_ASPECT_RATIOS, AI_VISUAL_STYLES } from '../constants/domain.js';

const savedPromptSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner reference is required'],
    },
    boardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisionBoard',
      default: null,
    },
    themeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisionTheme',
      default: null,
    },
    sceneDescription: {
      type: String,
      required: [true, 'Scene description is required'],
      trim: true,
      maxlength: 1500,
    },
    prompt: {
      type: String,
      required: [true, 'Prompt text is required'],
      trim: true,
      maxlength: 1500,
    },
    negativePrompt: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    styleNotes: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    style: {
      type: String,
      enum: AI_VISUAL_STYLES,
      default: 'editorial',
    },
    aspectRatio: {
      type: String,
      enum: AI_ASPECT_RATIOS,
      default: '16:9',
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (items) => items.length <= 10,
        message: 'At most 10 tags are allowed',
      },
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

savedPromptSchema.index({ owner: 1, createdAt: -1 });
savedPromptSchema.index({ owner: 1, boardId: 1 });

export const SavedPrompt =
  mongoose.models.SavedPrompt || mongoose.model('SavedPrompt', savedPromptSchema);
export default SavedPrompt;
