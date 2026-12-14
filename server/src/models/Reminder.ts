import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export const REMINDER_TYPES = ['birthday', 'follow_up', 'custom'] as const;
export type ReminderType = (typeof REMINDER_TYPES)[number];

const reminderSchema = new Schema(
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
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    type: {
      type: String,
      enum: REMINDER_TYPES,
      default: 'follow_up',
    },
    dueAt: {
      type: Date,
      required: true,
      index: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    recurringAnnual: {
      type: Boolean,
      default: false,
    },
    completed: {
      type: Boolean,
      default: false,
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

reminderSchema.index({ ownerId: 1, completed: 1, dueAt: 1 });

export type ReminderFields = InferSchemaType<typeof reminderSchema> & {
  createdAt: Date;
  updatedAt: Date;
};
export type ReminderDocument = mongoose.HydratedDocument<ReminderFields>;

export const Reminder =
  (mongoose.models.Reminder as mongoose.Model<ReminderFields>) ||
  mongoose.model<ReminderFields>('Reminder', reminderSchema);
