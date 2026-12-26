import mongoose from 'mongoose';
import {
  BOARD_VISIBILITIES,
  DEFAULT_TARGET_YEAR,
  USER_ROLES,
  USER_STATUSES,
} from '../constants/domain.js';

const preferencesSchema = new mongoose.Schema(
  {
    theme: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'light',
    },
    defaultBoardVisibility: {
      type: String,
      enum: BOARD_VISIBILITIES,
      default: 'private',
    },
    defaultTargetYear: {
      type: Number,
      min: 2020,
      max: 2100,
      default: DEFAULT_TARGET_YEAR,
    },
    language: {
      type: String,
      trim: true,
      maxlength: 16,
      default: 'en',
    },
    timezone: {
      type: String,
      trim: true,
      maxlength: 64,
      default: 'UTC',
    },
    dateFormat: {
      type: String,
      enum: ['locale', 'mdy', 'dmy', 'ymd'],
      default: 'locale',
    },
    notifications: {
      productUpdatesEmail: { type: Boolean, default: false },
      sharingActivityEmail: { type: Boolean, default: false },
    },
  },
  { _id: false }
);

function transformUser(_doc, ret) {
  delete ret.passwordHash;
  delete ret.__v;
  return ret;
}

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name must be at most 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, 'Email is too long'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    avatar: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'user',
    },
    status: {
      type: String,
      enum: USER_STATUSES,
      default: 'active',
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    previousLoginAt: {
      type: Date,
      default: null,
    },
    seenOnboarding: {
      type: [String],
      default: [],
    },
    preferences: {
      type: preferencesSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
    toJSON: { transform: transformUser },
    toObject: { transform: transformUser },
  }
);

export const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;
