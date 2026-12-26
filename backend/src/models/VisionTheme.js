import mongoose from 'mongoose';
import {
  DEFAULT_TARGET_YEAR,
  THEME_CATEGORIES,
  THEME_PRIORITIES,
  THEME_STATUSES,
} from '../constants/domain.js';

/**
 * VisionTheme stores a single goal / aspiration and its corresponding visual scene
 * inside a VisionBoard. Multiple goals in the same category are stored as separate
 * VisionTheme documents ordered by `position`.
 */
const visionThemeSchema = new mongoose.Schema(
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
    name: {
      type: String,
      required: [true, 'Theme name is required'],
      trim: true,
      minlength: [1, 'Theme name cannot be empty'],
      maxlength: [120, 'Theme name must be at most 120 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Theme slug is required'],
      trim: true,
      lowercase: true,
      maxlength: 140,
      match: [/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    category: {
      type: String,
      required: [true, 'Theme category is required'],
      enum: THEME_CATEGORIES,
      default: 'Personal Growth',
    },
    customCategoryName: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    goal: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    goalDescription: {
      type: String,
      trim: true,
      maxlength: 1200,
      default: '',
    },
    targetYear: {
      type: Number,
      min: 2020,
      max: 2100,
      default: DEFAULT_TARGET_YEAR,
    },
    targetDate: {
      type: Date,
      default: null,
    },
    priority: {
      type: String,
      enum: THEME_PRIORITIES,
      default: 'medium',
    },
    motivation: {
      type: String,
      trim: true,
      maxlength: 800,
      default: '',
    },
    measurableOutcome: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    sceneDescription: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    caption: {
      type: String,
      trim: true,
      maxlength: 240,
      default: '',
    },
    affirmation: {
      type: String,
      trim: true,
      maxlength: 240,
      default: '',
    },
    imageAssets: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'MediaAsset',
        },
      ],
      default: [],
    },
    position: {
      type: Number,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: THEME_STATUSES,
      default: 'active',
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

visionThemeSchema.index({ board: 1, position: 1 });
visionThemeSchema.index({ owner: 1, board: 1 });

export const VisionTheme =
  mongoose.models.VisionTheme || mongoose.model('VisionTheme', visionThemeSchema);
export default VisionTheme;
