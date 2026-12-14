import type mongoose from 'mongoose';
import {
  ContactActivity,
  type ActivityAction,
} from '../models/ContactActivity.js';

export async function logContactActivity(params: {
  ownerId: mongoose.Types.ObjectId | string;
  contactId: mongoose.Types.ObjectId | string;
  action: ActivityAction;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await ContactActivity.create({
      ownerId: params.ownerId,
      contactId: params.contactId,
      action: params.action,
      summary: params.summary,
      metadata: params.metadata ?? {},
    });
  } catch (err) {
    console.error('Failed to record contact activity:', err);
  }
}
