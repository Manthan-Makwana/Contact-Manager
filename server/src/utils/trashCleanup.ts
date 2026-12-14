import fs from 'node:fs/promises';
import path from 'node:path';
import type mongoose from 'mongoose';
import { Contact } from '../models/Contact.js';
import { ContactActivity } from '../models/ContactActivity.js';
import { Reminder } from '../models/Reminder.js';

export const TRASH_RETENTION_DAYS = 30;

export async function removeContactAvatarFile(avatarUrl?: string | null) {
  if (!avatarUrl || !avatarUrl.startsWith('/uploads/avatars/')) return;
  const rel = avatarUrl.replace(/^\/uploads\//, '');
  const fullPath = path.resolve(process.cwd(), 'uploads', rel);
  try {
    await fs.unlink(fullPath);
  } catch {
    // Ignore missing file
  }
}

export async function permanentlyDeleteContacts(
  ownerId: mongoose.Types.ObjectId | string,
  ids: Array<mongoose.Types.ObjectId | string>
): Promise<number> {
  if (ids.length === 0) return 0;

  const docs = await Contact.find({
    _id: { $in: ids },
    ownerId,
  })
    .select('_id avatarUrl')
    .lean();

  if (docs.length === 0) return 0;

  const foundIds = docs.map((d) => d._id);
  await Promise.all([
    Contact.deleteMany({ _id: { $in: foundIds }, ownerId }),
    ContactActivity.deleteMany({ contactId: { $in: foundIds }, ownerId }),
    Reminder.deleteMany({ contactId: { $in: foundIds }, ownerId }),
    ...docs.map((d) => removeContactAvatarFile(d.avatarUrl)),
  ]);

  return foundIds.length;
}

export async function purgeExpiredTrash(
  ownerId?: mongoose.Types.ObjectId | string
): Promise<number> {
  const cutoff = new Date(
    Date.now() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000
  );
  const query: Record<string, unknown> = {
    deletedAt: { $ne: null, $lte: cutoff },
  };
  if (ownerId) {
    query.ownerId = ownerId;
  }

  const expired = await Contact.find(query)
    .select('_id ownerId avatarUrl')
    .lean();

  if (expired.length === 0) return 0;

  const ids = expired.map((c) => c._id);
  await Promise.all([
    Contact.deleteMany({ _id: { $in: ids } }),
    ContactActivity.deleteMany({ contactId: { $in: ids } }),
    Reminder.deleteMany({ contactId: { $in: ids } }),
    ...expired.map((c) => removeContactAvatarFile(c.avatarUrl)),
  ]);

  return expired.length;
}
