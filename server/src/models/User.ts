import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export const THEME_OPTIONS = ['light', 'dark', 'system'] as const;
export type ThemeMode = (typeof THEME_OPTIONS)[number];

export const DEFAULT_TABLE_COLUMNS = [
  'name',
  'email',
  'phone',
  'company',
  'category',
  'groups',
  'favorite',
] as const;

const userPreferencesSchema = new Schema(
  {
    theme: {
      type: String,
      enum: THEME_OPTIONS,
      default: 'light',
    },
    defaultCountryCode: {
      type: String,
      default: '+1',
      trim: true,
      maxlength: 10,
    },
    timezone: {
      type: String,
      default: 'UTC',
      trim: true,
      maxlength: 80,
    },
    notifications: {
      birthdayReminders: { type: Boolean, default: true },
      followUpReminders: { type: Boolean, default: true },
      emailDigest: { type: Boolean, default: false },
    },
    tableColumns: {
      type: [String],
      default: () => [...DEFAULT_TABLE_COLUMNS],
    },
    viewMode: {
      type: String,
      enum: ['list', 'grid'],
      default: 'list',
    },
    defaultPageSize: {
      type: Number,
      default: 10,
      min: 5,
      max: 100,
    },
    showJobTitleInTable: {
      type: Boolean,
      default: true,
    },
    savedFilters: {
      sortBy: { type: String, default: 'firstName' },
      sortOrder: { type: String, default: 'asc' },
      category: { type: String, default: 'All' },
    },
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 160,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    avatarUrl: {
      type: String,
      default: '',
      trim: true,
    },
    resetPasswordTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    resetPasswordExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    preferences: {
      type: userPreferencesSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type UserFields = InferSchemaType<typeof userSchema>;
export type UserDocument = mongoose.HydratedDocument<UserFields>;

export const User =
  (mongoose.models.User as mongoose.Model<UserFields>) ||
  mongoose.model<UserFields>('User', userSchema);
