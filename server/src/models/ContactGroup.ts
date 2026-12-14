import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const contactGroupSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    color: {
      type: String,
      default: '#52525B',
      trim: true,
      maxlength: 24,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

contactGroupSchema.index({ ownerId: 1, name: 1 }, { unique: true });

export type ContactGroupFields = InferSchemaType<typeof contactGroupSchema> & {
  createdAt: Date;
  updatedAt: Date;
};
export type ContactGroupDocument = mongoose.HydratedDocument<ContactGroupFields>;

export const ContactGroup =
  (mongoose.models.ContactGroup as mongoose.Model<ContactGroupFields>) ||
  mongoose.model<ContactGroupFields>('ContactGroup', contactGroupSchema);
