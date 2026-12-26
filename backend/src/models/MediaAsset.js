import mongoose from 'mongoose';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_ASSET_TAGS,
  MAX_TAG_LENGTH,
  MEDIA_RESOURCE_TYPES,
  MEDIA_SOURCES,
} from '../constants/domain.js';

const dimensionsSchema = new mongoose.Schema(
  {
    width: { type: Number, min: 1, max: 20000, required: true },
    height: { type: Number, min: 1, max: 20000, required: true },
  },
  { _id: false }
);

const mediaMetadataSchema = new mongoose.Schema(
  {
    alt: { type: String, trim: true, maxlength: 240, default: '' },
    tags: {
      type: [{ type: String, trim: true, maxlength: MAX_TAG_LENGTH }],
      default: [],
    },
    dominantColor: { type: String, trim: true, maxlength: 32, default: null },
    promptSummary: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false }
);

const mediaAssetSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Asset owner is required'],
    },
    originalName: {
      type: String,
      required: [true, 'Original file name is required'],
      trim: true,
      maxlength: 255,
    },
    displayName: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
    publicId: {
      type: String,
      trim: true,
      maxlength: 255,
      default: undefined,
    },
    secureUrl: {
      type: String,
      required: [true, 'Secure URL is required'],
      trim: true,
      maxlength: 1000,
      match: [/^https?:\/\//i, 'secureUrl must use http or https scheme'],
    },
    thumbnailUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
      validate: {
        validator: (value) => value === null || /^https?:\/\//i.test(value),
        message: 'thumbnailUrl must use http or https scheme',
      },
    },
    previewUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
      validate: {
        validator: (value) => value === null || /^https?:\/\//i.test(value),
        message: 'previewUrl must use http or https scheme',
      },
    },
    resourceType: {
      type: String,
      enum: MEDIA_RESOURCE_TYPES,
      default: 'image',
    },
    format: {
      type: String,
      required: [true, 'File format is required'],
      trim: true,
      lowercase: true,
      enum: ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif'],
    },
    mimeType: {
      type: String,
      required: [true, 'MIME type is required'],
      enum: ALLOWED_IMAGE_MIME_TYPES,
    },
    size: {
      type: Number,
      required: [true, 'File size in bytes is required'],
      min: [1, 'File size must be greater than 0'],
      max: [100 * 1024 * 1024, 'File size exceeds maximum limit'],
    },
    dimensions: {
      type: dimensionsSchema,
      required: [true, 'Image dimensions are required'],
    },
    source: {
      type: String,
      enum: MEDIA_SOURCES,
      default: 'upload',
    },
    provider: {
      type: String,
      trim: true,
      maxlength: 64,
      default: 'cloudinary',
    },
    folder: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    tags: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: MAX_TAG_LENGTH }],
      default: [],
      validate: {
        validator: (items) => items.length <= MAX_ASSET_TAGS,
        message: `At most ${MAX_ASSET_TAGS} tags are allowed per asset`,
      },
    },
    altText: {
      type: String,
      trim: true,
      maxlength: 240,
      default: '',
    },
    isFavorite: {
      type: Boolean,
      default: false,
    },
    contentHash: {
      type: String,
      trim: true,
      maxlength: 64,
      default: undefined,
    },
    deleteStatus: {
      type: String,
      enum: ['active', 'pending_cleanup'],
      default: 'active',
    },
    metadata: {
      type: mediaMetadataSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        delete ret.contentHash;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.__v;
        delete ret.contentHash;
        return ret;
      },
    },
  }
);

mediaAssetSchema.index({ owner: 1, createdAt: -1 });
mediaAssetSchema.index({ owner: 1, source: 1 });
mediaAssetSchema.index({ owner: 1, isFavorite: 1, createdAt: -1 });
mediaAssetSchema.index({ owner: 1, contentHash: 1 }, { sparse: true });
mediaAssetSchema.index({ publicId: 1 }, { unique: true, sparse: true });

export const MediaAsset =
  mongoose.models.MediaAsset || mongoose.model('MediaAsset', mediaAssetSchema);
export default MediaAsset;
