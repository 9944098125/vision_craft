import mongoose from 'mongoose';
import {
  MAX_WEBSITE_IMAGE_NOTES,
  MAX_WEBSITE_SECTIONS,
  SLUG_REGEX,
  WEBSITE_LAYOUTS,
  WEBSITE_SECTION_TYPES,
  WEBSITE_STATUSES,
  WEBSITE_THEME_MODES,
} from '../constants/website.js';

const websiteSectionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 80 },
    type: { type: String, required: true, enum: WEBSITE_SECTION_TYPES },
    enabled: { type: Boolean, default: true },
    order: { type: Number, required: true, min: 0, max: 100 },
    title: { type: String, default: '', trim: true, maxlength: 140 },
    description: { type: String, default: '', trim: true, maxlength: 1200 },
  },
  { _id: false }
);

const websiteImageNoteSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 80 },
    elementId: { type: String, default: '', trim: true, maxlength: 100 },
    assetId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    title: { type: String, default: '', trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 800 },
    relatedGoal: { type: String, default: '', trim: true, maxlength: 160 },
    externalLink: { type: String, default: null, trim: true, maxlength: 500 },
    visible: { type: Boolean, default: true },
  },
  { _id: false }
);

const websiteThemeSchema = new mongoose.Schema(
  {
    mode: { type: String, enum: WEBSITE_THEME_MODES, default: 'light' },
    primaryColor: { type: String, default: '#9A5B32', trim: true, maxlength: 32 },
    backgroundColor: { type: String, default: '#FAF8F5', trim: true, maxlength: 32 },
    fontPairing: { type: String, default: 'studio-sans', trim: true, maxlength: 64 },
    heroImageElementId: { type: String, default: null, trim: true, maxlength: 100 },
    heroImageAssetId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
  },
  { _id: false }
);

const boardWebsiteSchema = new mongoose.Schema(
  {
    boardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisionBoard',
      required: true,
      unique: true,
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 64,
      validate: {
        validator: (val) => SLUG_REGEX.test(val),
        message: 'Slug may only contain lowercase letters, numbers, and single hyphens',
      },
    },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    subtitle: { type: String, default: '', trim: true, maxlength: 300 },
    layout: { type: String, enum: WEBSITE_LAYOUTS, default: 'editorial' },
    theme: { type: websiteThemeSchema, default: () => ({}) },
    sections: {
      type: [websiteSectionSchema],
      default: [],
      validate: {
        validator: (arr) => arr.length <= MAX_WEBSITE_SECTIONS,
        message: `Cannot exceed ${MAX_WEBSITE_SECTIONS} sections`,
      },
    },
    imageNotes: {
      type: [websiteImageNoteSchema],
      default: [],
      validate: {
        validator: (arr) => arr.length <= MAX_WEBSITE_IMAGE_NOTES,
        message: `Cannot exceed ${MAX_WEBSITE_IMAGE_NOTES} image notes`,
      },
    },
    status: { type: String, enum: WEBSITE_STATUSES, default: 'draft', index: true },
    publishedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
    },
  }
);

boardWebsiteSchema.index({ ownerId: 1, updatedAt: -1 });
boardWebsiteSchema.index({ slug: 1, status: 1 });

export const BoardWebsite = mongoose.model('BoardWebsite', boardWebsiteSchema);
export default BoardWebsite;
