import mongoose from 'mongoose';
import {
  MAX_CANVAS_DIMENSION,
  MAX_ELEMENTS_PER_BOARD,
  MIN_CANVAS_DIMENSION,
} from '../constants/domain.js';

export const TEMPLATE_CATEGORIES = Object.freeze([
  'Minimalist',
  'Career & Success',
  'Health & Wellness',
  'Travel & Adventure',
  'Finance & Abundance',
  'Personal Growth',
  'Relationships & Family',
  'Education & Learning',
  'Lifestyle & Home',
  'Creative & Artistic',
  'Spiritual & Mindfulness',
  'Custom Layouts',
]);

const templateElementSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 100 },
    type: { type: String, required: true, enum: ['image', 'text', 'shape', 'sticker'] },
    x: { type: Number, required: true, min: -2000, max: MAX_CANVAS_DIMENSION + 2000 },
    y: { type: Number, required: true, min: -2000, max: MAX_CANVAS_DIMENSION + 2000 },
    width: { type: Number, required: true, min: 1, max: MAX_CANVAS_DIMENSION },
    height: { type: Number, required: true, min: 1, max: MAX_CANVAS_DIMENSION },
    rotation: { type: Number, min: -360, max: 360, default: 0 },
    zIndex: { type: Number, min: 0, max: 10000, default: 0 },
    opacity: { type: Number, min: 0, max: 1, default: 1 },
    locked: { type: Boolean, default: false },
    hidden: { type: Boolean, default: false },
    content: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    assetId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    styles: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    metadata: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  },
  { _id: false }
);

const templateCanvasSchema = new mongoose.Schema(
  {
    width: { type: Number, min: MIN_CANVAS_DIMENSION, max: MAX_CANVAS_DIMENSION, default: 1600 },
    height: { type: Number, min: MIN_CANVAS_DIMENSION, max: MAX_CANVAS_DIMENSION, default: 1200 },
    backgroundColor: { type: String, trim: true, maxlength: 32, default: '#F7F5F0' },
    backgroundType: { type: String, enum: ['color', 'image'], default: 'color' },
    backgroundImageAssetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MediaAsset',
      default: null,
    },
    backgroundOpacity: { type: Number, min: 0, max: 1, default: 1 },
    showGrid: { type: Boolean, default: true },
    snapToGrid: { type: Boolean, default: true },
    gridSize: { type: Number, min: 4, max: 128, default: 20 },
  },
  { _id: false }
);

/**
 * MongoDB-backed Personal Templates strictly owned by one authenticated user.
 * System starter templates remain version-controlled in backend/src/constants/systemTemplates.js
 * so they are read-only, deterministic, and never duplicated by seeding.
 */
const templateSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Template owner is required'],
    },
    name: {
      type: String,
      required: [true, 'Template name is required'],
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 130,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    category: {
      type: String,
      enum: TEMPLATE_CATEGORIES,
      default: 'Custom Layouts',
    },
    tags: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 32 }],
      default: [],
    },
    layoutType: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'Custom',
    },
    colorPalette: {
      type: [{ type: String, trim: true, maxlength: 32 }],
      default: () => ['#F7F5F0', '#EFE6DC', '#9A5B32', '#1C1917'],
    },
    typography: {
      headingFont: { type: String, trim: true, maxlength: 80, default: 'Poppins' },
      bodyFont: { type: String, trim: true, maxlength: 80, default: 'Poppins' },
    },
    canvasSettings: {
      type: templateCanvasSchema,
      default: () => ({}),
    },
    designSettings: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
    elements: {
      type: [templateElementSchema],
      default: [],
      validate: {
        validator(items) {
          if (items.length > MAX_ELEMENTS_PER_BOARD) return false;
          const ids = new Set(items.map((i) => i.id));
          return ids.size === items.length;
        },
        message: 'Template elements must have unique IDs and remain within canvas limits',
      },
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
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
  }
);

templateSchema.index({ owner: 1, updatedAt: -1 });
templateSchema.index({ owner: 1, category: 1 });

export const Template = mongoose.models.Template || mongoose.model('Template', templateSchema);
export default Template;
