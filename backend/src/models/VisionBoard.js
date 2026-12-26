import mongoose from 'mongoose';
import {
  BOARD_STATUSES,
  BOARD_VISIBILITIES,
  DEFAULT_TARGET_YEAR,
  DISCOVERY_COMPLETION_STATUSES,
  ELEMENT_TYPES,
  MAX_CANVAS_DIMENSION,
  MAX_ELEMENTS_PER_BOARD,
  MIN_CANVAS_DIMENSION,
} from '../constants/domain.js';

const elementStylesSchema = new mongoose.Schema(
  {
    color: { type: String, trim: true, maxlength: 32 },
    backgroundColor: { type: String, trim: true, maxlength: 32 },
    borderColor: { type: String, trim: true, maxlength: 32 },
    borderWidth: { type: Number, min: 0, max: 24, default: 0 },
    borderRadius: { type: Number, min: 0, max: 500, default: 0 },
    fontFamily: { type: String, trim: true, maxlength: 80, default: 'Poppins' },
    fontSize: { type: Number, min: 8, max: 240, default: 16 },
    fontWeight: { type: Number, enum: [400, 600, 800], default: 600 },
    textAlign: { type: String, enum: ['left', 'center', 'right'], default: 'left' },
    lineHeight: { type: Number, min: 0.8, max: 3, default: 1.4 },
    letterSpacing: { type: Number, min: -10, max: 40, default: 0 },
    padding: { type: Number, min: 0, max: 120, default: 0 },
    shadow: { type: String, enum: ['none', 'sm', 'md', 'lg'], default: 'none' },
  },
  { _id: false }
);

const elementContentSchema = new mongoose.Schema(
  {
    text: { type: String, maxlength: 2000, default: '' },
    caption: { type: String, maxlength: 300, default: '' },
    url: { type: String, trim: true, maxlength: 1000, default: '' },
    alt: { type: String, trim: true, maxlength: 240, default: '' },
    fit: { type: String, enum: ['cover', 'contain', 'fill'], default: 'cover' },
    shapeKind: {
      type: String,
      enum: ['rectangle', 'rounded-rectangle', 'circle', 'pill', 'line', 'frame'],
      default: null,
    },
    stickerKey: { type: String, trim: true, maxlength: 80, default: null },
  },
  { _id: false }
);

const elementMetadataSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 100, default: '' },
    assetRemoved: { type: Boolean, default: false },
    aiGenerated: { type: Boolean, default: false },
  },
  { _id: false }
);

const boardElementSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: [true, 'Element id is required'],
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    type: {
      type: String,
      required: [true, 'Element type is required'],
      enum: ELEMENT_TYPES,
    },
    x: {
      type: Number,
      required: true,
      min: -2000,
      max: MAX_CANVAS_DIMENSION + 2000,
      default: 0,
    },
    y: {
      type: Number,
      required: true,
      min: -2000,
      max: MAX_CANVAS_DIMENSION + 2000,
      default: 0,
    },
    width: {
      type: Number,
      required: true,
      min: [1, 'Element width must be positive'],
      max: [MAX_CANVAS_DIMENSION, 'Element width exceeds canvas maximum'],
      default: 200,
    },
    height: {
      type: Number,
      required: true,
      min: [1, 'Element height must be positive'],
      max: [MAX_CANVAS_DIMENSION, 'Element height exceeds canvas maximum'],
      default: 150,
    },
    rotation: {
      type: Number,
      min: -360,
      max: 360,
      default: 0,
    },
    zIndex: {
      type: Number,
      min: 0,
      max: 10000,
      default: 0,
    },
    opacity: {
      type: Number,
      min: [0, 'Opacity must be between 0 and 1'],
      max: [1, 'Opacity must be between 0 and 1'],
      default: 1,
    },
    locked: {
      type: Boolean,
      default: false,
    },
    hidden: {
      type: Boolean,
      default: false,
    },
    content: {
      type: elementContentSchema,
      default: () => ({}),
    },
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MediaAsset',
      default: null,
    },
    themeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisionTheme',
      default: null,
    },
    styles: {
      type: elementStylesSchema,
      default: () => ({}),
    },
    metadata: {
      type: elementMetadataSchema,
      default: () => ({}),
    },
  },
  { _id: false }
);

const designSettingsSchema = new mongoose.Schema(
  {
    fontFamily: { type: String, trim: true, maxlength: 80, default: 'Poppins' },
    accentColor: { type: String, trim: true, maxlength: 32, default: '#9a5b32' },
    paletteId: { type: String, trim: true, maxlength: 64, default: 'warm-paper' },
    showCaptions: { type: Boolean, default: true },
  },
  { _id: false }
);

const canvasSettingsSchema = new mongoose.Schema(
  {
    width: {
      type: Number,
      min: MIN_CANVAS_DIMENSION,
      max: MAX_CANVAS_DIMENSION,
      default: 1280,
    },
    height: {
      type: Number,
      min: MIN_CANVAS_DIMENSION,
      max: MAX_CANVAS_DIMENSION,
      default: 800,
    },
    backgroundColor: {
      type: String,
      trim: true,
      maxlength: 32,
      default: '#f7f5f0',
    },
    backgroundType: {
      type: String,
      enum: ['color', 'image'],
      default: 'color',
    },
    backgroundImageAssetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MediaAsset',
      default: null,
    },
    backgroundOpacity: {
      type: Number,
      min: 0,
      max: 1,
      default: 1,
    },
    showGrid: {
      type: Boolean,
      default: true,
    },
    snapToGrid: {
      type: Boolean,
      default: true,
    },
    gridSize: {
      type: Number,
      min: 4,
      max: 128,
      default: 20,
    },
  },
  { _id: false }
);

const discoveryCategorySchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    customName: { type: String, trim: true, maxlength: 60, default: '' },
  },
  { _id: false }
);

const discoveryProgressSchema = new mongoose.Schema(
  {
    currentStep: { type: Number, min: 0, max: 7, default: 0 },
    selectedCategories: { type: [discoveryCategorySchema], default: [] },
    completionStatus: {
      type: String,
      enum: DISCOVERY_COMPLETION_STATUSES,
      default: 'not_started',
    },
    lastCompletedStep: { type: Number, min: -1, max: 7, default: -1 },
    updatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const visionBoardSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Board owner is required'],
    },
    title: {
      type: String,
      required: [true, 'Board title is required'],
      trim: true,
      minlength: [1, 'Board title cannot be empty'],
      maxlength: [120, 'Board title must be at most 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Board description must be at most 1000 characters'],
      default: '',
    },
    targetYear: {
      type: Number,
      min: 2020,
      max: 2100,
      default: DEFAULT_TARGET_YEAR,
    },
    visibility: {
      type: String,
      enum: BOARD_VISIBILITIES,
      default: 'private',
    },
    status: {
      type: String,
      enum: BOARD_STATUSES,
      default: 'active',
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    templateId: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },
    designSettings: {
      type: designSettingsSchema,
      default: () => ({}),
    },
    canvasSettings: {
      type: canvasSettingsSchema,
      default: () => ({}),
    },
    // Embedded elements keep full-board reads atomic (single round trip) and avoid cross-collection joins.
    // Bounded at MAX_ELEMENTS_PER_BOARD to remain well inside MongoDB's 16 MB document limit.
    elements: {
      type: [boardElementSchema],
      default: [],
      validate: {
        validator(items) {
          if (items.length > MAX_ELEMENTS_PER_BOARD) return false;
          const ids = new Set(items.map((item) => item.id));
          return ids.size === items.length;
        },
        message: `Board elements must have unique ids and cannot exceed ${MAX_ELEMENTS_PER_BOARD} items`,
      },
    },
    revision: {
      type: Number,
      min: 1,
      default: 1,
    },
    discovery: {
      type: discoveryProgressSchema,
      default: () => ({}),
    },
    lastEditedAt: {
      type: Date,
      default: Date.now,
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

visionBoardSchema.index({ owner: 1, updatedAt: -1 });
visionBoardSchema.index({ owner: 1, targetYear: 1 });
visionBoardSchema.index({ owner: 1, status: 1 });
visionBoardSchema.index({ visibility: 1, status: 1 });

export const VisionBoard =
  mongoose.models.VisionBoard || mongoose.model('VisionBoard', visionBoardSchema);
export default VisionBoard;
