import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export const ACTIVITY_ACTIONS = [
  'created',
  'updated',
  'group_changed',
  'favorite_changed',
  'note_added',
  'deleted',
  'restored',
  'merged',
] as const;

export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

const contactActivitySchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    contactId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
      required: true,
      index: true,
    },
    action: {
      type: String,
      enum: ACTIVITY_ACTIONS,
      required: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    versionKey: false,
  }
);

contactActivitySchema.index({ ownerId: 1, contactId: 1, createdAt: -1 });

export type ContactActivityFields = InferSchemaType<typeof contactActivitySchema>;
export type ContactActivityDocument = mongoose.HydratedDocument<ContactActivityFields>;

export const ContactActivity =
  (mongoose.models.ContactActivity as mongoose.Model<ContactActivityFields>) ||
  mongoose.model<ContactActivityFields>('ContactActivity', contactActivitySchema);
