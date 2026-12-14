import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export const CONTACT_CATEGORIES = [
  'Client',
  'Partner',
  'Vendor',
  'Team',
  'Lead',
  'Other',
] as const;

export type ContactCategory = (typeof CONTACT_CATEGORIES)[number];

const phoneEntrySchema = new Schema(
  {
    label: { type: String, default: 'Work', trim: true, maxlength: 40 },
    value: { type: String, required: true, trim: true, maxlength: 40 },
    normalized: { type: String, default: '', trim: true, maxlength: 32 },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: false }
);

const emailEntrySchema = new Schema(
  {
    label: { type: String, default: 'Work', trim: true, maxlength: 40 },
    value: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 160,
    },
    normalized: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
      maxlength: 160,
    },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: false }
);

const addressEntrySchema = new Schema(
  {
    label: { type: String, default: 'Office', trim: true, maxlength: 40 },
    street: { type: String, default: '', trim: true, maxlength: 160 },
    city: { type: String, default: '', trim: true, maxlength: 80 },
    state: { type: String, default: '', trim: true, maxlength: 80 },
    postalCode: { type: String, default: '', trim: true, maxlength: 30 },
    country: { type: String, default: '', trim: true, maxlength: 80 },
    formatted: { type: String, default: '', trim: true, maxlength: 300 },
  },
  { _id: false }
);

const socialLinkSchema = new Schema(
  {
    platform: { type: String, required: true, trim: true, maxlength: 40 },
    url: { type: String, required: true, trim: true, maxlength: 300 },
  },
  { _id: false }
);

const customFieldSchema = new Schema(
  {
    key: { type: String, required: true, trim: true, maxlength: 60 },
    value: { type: String, default: '', trim: true, maxlength: 240 },
  },
  { _id: false }
);

const contactSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
      default: null,
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 160,
    },
    emails: {
      type: [emailEntrySchema],
      default: [],
    },
    phone: {
      type: String,
      default: '',
      trim: true,
      maxlength: 40,
    },
    phones: {
      type: [phoneEntrySchema],
      default: [],
    },
    company: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    jobTitle: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: CONTACT_CATEGORIES,
      default: 'Client',
    },
    address: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    addresses: {
      type: [addressEntrySchema],
      default: [],
    },
    avatarUrl: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    birthday: {
      type: Date,
      default: null,
    },
    website: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    socialLinks: {
      type: [socialLinkSchema],
      default: [],
    },
    customFields: {
      type: [customFieldSchema],
      default: [],
    },
    groups: [
      {
        type: Schema.Types.ObjectId,
        ref: 'ContactGroup',
      },
    ],
    tags: {
      type: [String],
      default: [],
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 4000,
    },
    isFavorite: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    lastViewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

contactSchema.index({ ownerId: 1, deletedAt: 1, firstName: 1, lastName: 1 });
contactSchema.index({ ownerId: 1, deletedAt: 1, company: 1 });
contactSchema.index({ ownerId: 1, deletedAt: 1, category: 1 });
contactSchema.index({ ownerId: 1, deletedAt: 1, isFavorite: 1 });
contactSchema.index({ ownerId: 1, deletedAt: 1, createdAt: -1 });
contactSchema.index({ ownerId: 1, deletedAt: 1, lastViewedAt: -1 });
contactSchema.index({ ownerId: 1, deletedAt: 1, birthday: 1 });
contactSchema.index({ ownerId: 1, deletedAt: 1, groups: 1 });
contactSchema.index({ ownerId: 1, deletedAt: 1, tags: 1 });
contactSchema.index({ ownerId: 1, deletedAt: 1, 'emails.normalized': 1 });
contactSchema.index({ ownerId: 1, deletedAt: 1, 'phones.normalized': 1 });
contactSchema.index(
  { ownerId: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { deletedAt: null, ownerId: { $type: 'objectId' } },
  }
);

export type ContactFields = InferSchemaType<typeof contactSchema> & {
  createdAt: Date;
  updatedAt: Date;
};
export type ContactDocument = mongoose.HydratedDocument<ContactFields>;

export const Contact =
  (mongoose.models.Contact as mongoose.Model<ContactFields>) ||
  mongoose.model<ContactFields>('Contact', contactSchema);
