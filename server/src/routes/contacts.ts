import fs from 'node:fs/promises';
import path from 'node:path';
import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { Contact, CONTACT_CATEGORIES } from '../models/Contact.js';
import { ContactActivity } from '../models/ContactActivity.js';
import { ContactGroup } from '../models/ContactGroup.js';
import { Reminder } from '../models/Reminder.js';
import { seedContactsForUser } from '../seed/sampleContacts.js';
import { logContactActivity } from '../utils/activityLogger.js';
import { buildNormalizedContactData } from '../utils/contactNormalizer.js';
import { findDuplicatePairs, findPotentialDuplicates } from '../utils/duplicates.js';
import { serializeContactsToVCard } from '../utils/importExport.js';
import { escapeRegex } from '../utils/normalize.js';
import {
  permanentlyDeleteContacts,
  purgeExpiredTrash,
  removeContactAvatarFile,
} from '../utils/trashCleanup.js';
import {
  bulkIdsSchema,
  contactPayloadSchema,
  contactUpdateSchema,
} from '../validation/contactSchema.js';
import importExportRouter from './importExport.js';

const router = Router();
router.use(requireAuth);
router.use('/', importExportRouter);

const RECENT_DAYS_WINDOW = 14;

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Only JPG, PNG, and WebP images are supported.'));
      return;
    }
    cb(null, true);
  },
});

function formatDuplicateEmailError(err: unknown): {
  status: number;
  body: Record<string, unknown>;
} | null {
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    return {
      status: 409,
      body: {
        message: 'A contact with this email address already exists.',
        errors: {
          email: 'A contact with this email address already exists.',
        },
      },
    };
  }
  return null;
}

async function syncBirthdayReminder(
  ownerId: mongoose.Types.ObjectId,
  contactId: mongoose.Types.ObjectId,
  fullName: string,
  birthday: Date | null | undefined
) {
  if (!birthday) {
    await Reminder.deleteMany({ ownerId, contactId, type: 'birthday' });
    return;
  }

  const now = new Date();
  let dueAt = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      birthday.getUTCMonth(),
      birthday.getUTCDate(),
      9,
      0,
      0
    )
  );
  if (dueAt.getTime() < now.getTime() - 24 * 60 * 60 * 1000) {
    dueAt.setUTCFullYear(dueAt.getUTCFullYear() + 1);
  }

  const existing = await Reminder.findOne({
    ownerId,
    contactId,
    type: 'birthday',
    completed: false,
  });

  if (existing) {
    existing.title = `${fullName}'s Birthday`;
    existing.dueAt = dueAt;
    existing.recurringAnnual = true;
    await existing.save();
  } else {
    await Reminder.create({
      ownerId,
      contactId,
      title: `${fullName}'s Birthday`,
      type: 'birthday',
      dueAt,
      recurringAnnual: true,
      notes: 'Annual birthday reminder',
    });
  }
}

async function getDirectorySummary(ownerId: mongoose.Types.ObjectId) {
  const recentCutoff = new Date(
    Date.now() - RECENT_DAYS_WINDOW * 24 * 60 * 60 * 1000
  );

  const [allCount, favoritesCount, recentCount, trashCount, categoryAgg] =
    await Promise.all([
      Contact.countDocuments({ ownerId, deletedAt: null }),
      Contact.countDocuments({ ownerId, deletedAt: null, isFavorite: true }),
      Contact.countDocuments({
        ownerId,
        deletedAt: null,
        createdAt: { $gte: recentCutoff },
      }),
      Contact.countDocuments({ ownerId, deletedAt: { $ne: null } }),
      Contact.aggregate<{ _id: string; count: number }>([
        { $match: { ownerId, deletedAt: null } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
    ]);

  const categoryCounts: Record<string, number> = {};
  for (const cat of CONTACT_CATEGORIES) {
    categoryCounts[cat] = 0;
  }
  for (const row of categoryAgg) {
    if (row._id) categoryCounts[row._id] = row.count;
  }

  return {
    allCount,
    favoritesCount,
    recentCount,
    trashCount,
    categoryCounts,
  };
}

function buildSortQuery(
  sortByRaw: unknown,
  sortOrderRaw: unknown
): Record<string, 1 | -1> {
  const sortBy = typeof sortByRaw === 'string' ? sortByRaw : 'firstName';
  const sortOrder = sortOrderRaw === 'desc' ? -1 : 1;

  switch (sortBy) {
    case 'name':
    case 'firstName':
      return { firstName: sortOrder, lastName: sortOrder, _id: 1 };
    case 'company':
      return { company: sortOrder, firstName: 1, _id: 1 };
    case 'category':
      return { category: sortOrder, firstName: 1, _id: 1 };
    case 'updatedAt':
      return { updatedAt: sortOrder, _id: 1 };
    case 'createdAt':
      return { createdAt: sortOrder, _id: 1 };
    case 'lastViewedAt':
      return { lastViewedAt: -1, updatedAt: -1 };
    case 'deletedAt':
      return { deletedAt: -1, _id: 1 };
    default:
      return { firstName: 1, lastName: 1, _id: 1 };
  }
}

router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ownerId = req.user!._id;
    const isTrashed = req.query.trashed === 'true';

    if (isTrashed) {
      await purgeExpiredTrash(ownerId);
    }

    const page = Math.max(
      1,
      Number.parseInt(String(req.query.page ?? '1'), 10) || 1
    );
    const rawLimit = Number.parseInt(String(req.query.limit ?? '10'), 10) || 10;
    const limit = Math.min(100, Math.max(1, rawLimit));

    const filter: Record<string, unknown> = {
      ownerId,
      deletedAt: isTrashed ? { $ne: null } : null,
    };

    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const matchingGroups = await ContactGroup.find({
        ownerId,
        name: regex,
      })
        .select('_id')
        .lean();
      const groupIds = matchingGroups.map((g) => g._id);

      const orConditions: Array<Record<string, unknown>> = [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        { 'emails.value': regex },
        { phone: regex },
        { 'phones.value': regex },
        { company: regex },
        { jobTitle: regex },
        { address: regex },
        { 'addresses.formatted': regex },
        { tags: regex },
        { notes: regex },
      ];
      if (groupIds.length > 0) {
        orConditions.push({ groups: { $in: groupIds } });
      }
      filter.$or = orConditions;
    }

    const category =
      typeof req.query.category === 'string' ? req.query.category.trim() : '';
    if (category && category !== 'All') {
      filter.category = category;
    }

    if (req.query.favorite === 'true') {
      filter.isFavorite = true;
    }

    if (req.query.recent === 'true') {
      filter.createdAt = {
        $gte: new Date(Date.now() - RECENT_DAYS_WINDOW * 24 * 60 * 60 * 1000),
      };
    }

    if (req.query.recentlyViewed === 'true') {
      filter.lastViewedAt = { $ne: null };
    }

    const groupId =
      typeof req.query.groupId === 'string' ? req.query.groupId.trim() : '';
    if (groupId && mongoose.Types.ObjectId.isValid(groupId)) {
      filter.groups = new mongoose.Types.ObjectId(groupId);
    }

    const tag = typeof req.query.tag === 'string' ? req.query.tag.trim() : '';
    if (tag) {
      filter.tags = new RegExp(`^${escapeRegex(tag)}$`, 'i');
    }

    if (req.query.hasBirthday === 'true') {
      filter.birthday = { $ne: null };
    }

    const createdFrom =
      typeof req.query.createdFrom === 'string' ? req.query.createdFrom : '';
    const createdTo =
      typeof req.query.createdTo === 'string' ? req.query.createdTo : '';
    if (createdFrom || createdTo) {
      const range: Record<string, Date> = {};
      if (createdFrom) {
        const d = new Date(createdFrom);
        if (!Number.isNaN(d.getTime())) range.$gte = d;
      }
      if (createdTo) {
        const d = new Date(createdTo);
        if (!Number.isNaN(d.getTime())) {
          d.setHours(23, 59, 59, 999);
          range.$lte = d;
        }
      }
      if (Object.keys(range).length > 0) {
        filter.createdAt = range;
      }
    }

    const sort = isTrashed
      ? buildSortQuery('deletedAt', 'desc')
      : req.query.recentlyViewed === 'true'
        ? buildSortQuery('lastViewedAt', 'desc')
        : buildSortQuery(req.query.sortBy, req.query.sortOrder);

    const [total, contacts, summary] = await Promise.all([
      Contact.countDocuments(filter),
      Contact.find(filter)
        .populate('groups', 'name color')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      getDirectorySummary(ownerId),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.json({
      data: contacts,
      pagination: {
        total,
        page: Math.min(page, totalPages),
        limit,
        totalPages,
      },
      summary,
    });
  } catch (err) {
    console.error('Error listing contacts:', err);
    res.status(500).json({ message: 'Failed to load contacts.' });
  }
});

router.get('/duplicates', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const pairs = await findDuplicatePairs(req.user!._id);
    res.json({ data: pairs });
  } catch (err) {
    console.error('Error listing duplicates:', err);
    res.status(500).json({ message: 'Failed to scan for duplicate contacts.' });
  }
});

router.post('/duplicates/check', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const matches = await findPotentialDuplicates(req.user!._id, req.body ?? {});
    res.json({ data: matches });
  } catch (err) {
    console.error('Error checking duplicates:', err);
    res.status(500).json({ message: 'Failed to check duplicates.' });
  }
});

const mergeContactsSchema = z.object({
  primaryId: z.string().trim().min(1),
  secondaryId: z.string().trim().min(1),
  mergedData: contactUpdateSchema,
});

router.post('/merge', async (req: AuthenticatedRequest, res: Response) => {
  const parsed = mergeContactsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid merge payload.' });
    return;
  }

  const { primaryId, secondaryId, mergedData } = parsed.data;
  if (
    !mongoose.Types.ObjectId.isValid(primaryId) ||
    !mongoose.Types.ObjectId.isValid(secondaryId) ||
    primaryId === secondaryId
  ) {
    res.status(400).json({ message: 'Provide two distinct valid contacts to merge.' });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const [primary, secondary] = await Promise.all([
      Contact.findOne({ _id: primaryId, ownerId, deletedAt: null }),
      Contact.findOne({ _id: secondaryId, ownerId, deletedAt: null }),
    ]);

    if (!primary || !secondary) {
      res.status(404).json({ message: 'One or both contacts were not found.' });
      return;
    }

    const normalized = buildNormalizedContactData(mergedData, primary);

    // Temporarily delete secondary first if merged primary email equals secondary's email
    await Contact.deleteOne({ _id: secondary._id, ownerId });

    const updated = await Contact.findOneAndUpdate(
      { _id: primary._id, ownerId },
      { $set: normalized },
      { new: true, runValidators: true }
    )
      .populate('groups', 'name color')
      .lean();

    await Promise.all([
      Reminder.updateMany(
        { ownerId, contactId: secondary._id },
        { $set: { contactId: primary._id } }
      ),
      ContactActivity.deleteMany({ ownerId, contactId: secondary._id }),
      removeContactAvatarFile(secondary.avatarUrl),
      logContactActivity({
        ownerId,
        contactId: primary._id,
        action: 'merged',
        summary: `Merged duplicate record "${secondary.firstName} ${secondary.lastName}" into this contact`,
        metadata: {
          mergedFromId: String(secondary._id),
          mergedFromEmail: secondary.email,
        },
      }),
    ]);

    res.json({ data: updated, mergedOutId: secondaryId });
  } catch (err) {
    console.error('Error merging contacts:', err);
    res.status(500).json({ message: 'Failed to merge contacts.' });
  }
});

router.post('/bulk-delete', async (req: AuthenticatedRequest, res: Response) => {
  const parsed = bulkIdsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message ?? 'Invalid contact selection.',
    });
    return;
  }

  const validIds = parsed.data.ids.filter((id) =>
    mongoose.Types.ObjectId.isValid(id)
  );
  if (validIds.length === 0) {
    res.status(400).json({ message: 'No valid contact IDs provided.' });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const permanent = Boolean(req.body?.permanent);

    if (permanent) {
      const deletedCount = await permanentlyDeleteContacts(ownerId, validIds);
      res.json({
        message: `${deletedCount} contact${deletedCount === 1 ? '' : 's'} permanently deleted.`,
        deletedCount,
      });
      return;
    }

    const now = new Date();
    const result = await Contact.updateMany(
      { _id: { $in: validIds }, ownerId, deletedAt: null },
      { $set: { deletedAt: now } }
    );

    await Promise.all(
      validIds.map((cid) =>
        logContactActivity({
          ownerId,
          contactId: cid,
          action: 'deleted',
          summary: 'Moved contact to Trash',
        })
      )
    );

    res.json({
      message: `${result.modifiedCount} contact${result.modifiedCount === 1 ? '' : 's'} moved to Trash.`,
      deletedCount: result.modifiedCount,
    });
  } catch (err) {
    console.error('Error bulk deleting contacts:', err);
    res.status(500).json({ message: 'Failed to delete selected contacts.' });
  }
});

router.post('/bulk-restore', async (req: AuthenticatedRequest, res: Response) => {
  const parsed = bulkIdsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message ?? 'Invalid contact selection.',
    });
    return;
  }

  const validIds = parsed.data.ids.filter((id) =>
    mongoose.Types.ObjectId.isValid(id)
  );
  if (validIds.length === 0) {
    res.status(400).json({ message: 'No valid contact IDs provided.' });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const result = await Contact.updateMany(
      { _id: { $in: validIds }, ownerId, deletedAt: { $ne: null } },
      { $set: { deletedAt: null } }
    );

    await Promise.all(
      validIds.map((cid) =>
        logContactActivity({
          ownerId,
          contactId: cid,
          action: 'restored',
          summary: 'Restored contact from Trash',
        })
      )
    );

    res.json({
      message: `Restored ${result.modifiedCount} contact${result.modifiedCount === 1 ? '' : 's'}.`,
      restoredCount: result.modifiedCount,
    });
  } catch (err) {
    console.error('Error bulk restoring contacts:', err);
    res.status(500).json({ message: 'Failed to restore selected contacts.' });
  }
});

router.post('/trash/empty', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ownerId = req.user!._id;
    const trashed = await Contact.find({
      ownerId,
      deletedAt: { $ne: null },
    })
      .select('_id')
      .lean();

    const deletedCount = await permanentlyDeleteContacts(
      ownerId,
      trashed.map((c) => c._id)
    );
    res.json({
      message: `Trash emptied (${deletedCount} contact${deletedCount === 1 ? '' : 's'} removed).`,
      deletedCount,
    });
  } catch (err) {
    console.error('Error emptying trash:', err);
    res.status(500).json({ message: 'Failed to empty Trash.' });
  }
});

router.post('/seed', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const force = Boolean(req.body?.force);
    const insertedCount = await seedContactsForUser(req.user!._id, force);
    res.json({
      message:
        insertedCount > 0
          ? `Seeded ${insertedCount} sample enterprise contacts.`
          : 'Sample contacts already exist.',
      insertedCount,
    });
  } catch (err) {
    console.error('Error seeding contacts:', err);
    res.status(500).json({ message: 'Failed to seed sample contacts.' });
  }
});

router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: 'Invalid contact ID.' });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const trackView = req.query.trackView === 'true';

    const contact = trackView
      ? await Contact.findOneAndUpdate(
          { _id: id, ownerId },
          { $set: { lastViewedAt: new Date() } },
          { new: true }
        )
          .populate('groups', 'name color')
          .lean()
      : await Contact.findOne({ _id: id, ownerId })
          .populate('groups', 'name color')
          .lean();

    if (!contact) {
      res.status(404).json({ message: 'Contact not found.' });
      return;
    }

    const activities = await ContactActivity.find({
      ownerId,
      contactId: contact._id,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.json({ data: contact, activities });
  } catch (err) {
    console.error('Error fetching contact:', err);
    res.status(500).json({ message: 'Failed to load contact.' });
  }
});

router.get('/:id/activities', async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: 'Invalid contact ID.' });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const contact = await Contact.findOne({ _id: id, ownerId })
      .select('_id')
      .lean();
    if (!contact) {
      res.status(404).json({ message: 'Contact not found.' });
      return;
    }

    const activities = await ContactActivity.find({ ownerId, contactId: id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({ data: activities });
  } catch (err) {
    console.error('Error fetching activities:', err);
    res.status(500).json({ message: 'Failed to load activity history.' });
  }
});

router.get('/:id/vcard', async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: 'Invalid contact ID.' });
    return;
  }

  try {
    const contact = await Contact.findOne({
      _id: id,
      ownerId: req.user!._id,
    }).lean();
    if (!contact) {
      res.status(404).json({ message: 'Contact not found.' });
      return;
    }

    const vcf = serializeContactsToVCard([contact]);
    const fileSlug = `${contact.firstName}-${contact.lastName}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');

    res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileSlug || 'contact'}.vcf"`
    );
    res.send(vcf);
  } catch (err) {
    console.error('Error exporting vCard:', err);
    res.status(500).json({ message: 'Failed to export vCard.' });
  }
});

router.post(
  '/:id/avatar',
  (req, res, next) => {
    avatarUpload.single('avatar')(req, res, (err) => {
      if (err) {
        res.status(400).json({ message: err.message || 'Invalid image upload.' });
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id);
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ message: 'Invalid contact ID.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ message: 'Select an image file to upload.' });
      return;
    }

    try {
      const ownerId = req.user!._id;
      const contact = await Contact.findOne({
        _id: id,
        ownerId,
        deletedAt: null,
      });
      if (!contact) {
        res.status(404).json({ message: 'Contact not found.' });
        return;
      }

      const ext =
        req.file.mimetype === 'image/png'
          ? '.png'
          : req.file.mimetype === 'image/webp'
            ? '.webp'
            : '.jpg';
      const userDir = path.resolve(
        process.cwd(),
        'uploads',
        'avatars',
        String(ownerId)
      );
      await fs.mkdir(userDir, { recursive: true });

      const filename = `${id}-${Date.now()}${ext}`;
      await fs.writeFile(path.join(userDir, filename), req.file.buffer);

      await removeContactAvatarFile(contact.avatarUrl);
      const avatarUrl = `/uploads/avatars/${String(ownerId)}/${filename}`;
      contact.avatarUrl = avatarUrl;
      await contact.save();

      await logContactActivity({
        ownerId,
        contactId: contact._id,
        action: 'updated',
        summary: 'Updated profile photograph',
      });

      const populated = await Contact.findById(contact._id)
        .populate('groups', 'name color')
        .lean();

      res.json({ data: populated });
    } catch (err) {
      console.error('Error uploading avatar:', err);
      res.status(500).json({ message: 'Failed to upload profile photo.' });
    }
  }
);

router.delete('/:id/avatar', async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: 'Invalid contact ID.' });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const contact = await Contact.findOne({ _id: id, ownerId });
    if (!contact) {
      res.status(404).json({ message: 'Contact not found.' });
      return;
    }

    await removeContactAvatarFile(contact.avatarUrl);
    contact.avatarUrl = '';
    await contact.save();

    const populated = await Contact.findById(contact._id)
      .populate('groups', 'name color')
      .lean();
    res.json({ data: populated });
  } catch (err) {
    console.error('Error removing avatar:', err);
    res.status(500).json({ message: 'Failed to remove profile photo.' });
  }
});

router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const parsed = contactPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    res.status(400).json({
      message: 'Please review the highlighted fields.',
      errors: fieldErrors,
    });
    return;
  }

  const hasAnyEmail =
    Boolean(parsed.data.email?.trim()) ||
    Boolean(parsed.data.emails?.some((e) => e.value.trim()));
  if (!hasAnyEmail) {
    res.status(400).json({
      message: 'Please review the highlighted fields.',
      errors: { email: 'Email address is required' },
    });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const normalized = buildNormalizedContactData(parsed.data);
    const created = await Contact.create({
      ...normalized,
      ownerId,
    });

    const fullName = `${created.firstName} ${created.lastName}`.trim();
    await Promise.all([
      logContactActivity({
        ownerId,
        contactId: created._id,
        action: 'created',
        summary: `Created contact ${fullName}`,
      }),
      syncBirthdayReminder(ownerId, created._id, fullName, created.birthday),
    ]);

    const populated = await Contact.findById(created._id)
      .populate('groups', 'name color')
      .lean();

    res.status(201).json({ data: populated });
  } catch (err) {
    const duplicate = formatDuplicateEmailError(err);
    if (duplicate) {
      res.status(duplicate.status).json(duplicate.body);
      return;
    }
    console.error('Error creating contact:', err);
    res.status(500).json({ message: 'Failed to create contact.' });
  }
});

async function handleUpdate(req: AuthenticatedRequest, res: Response) {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: 'Invalid contact ID.' });
    return;
  }

  const parsed = contactUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    res.status(400).json({
      message: 'Please review the highlighted fields.',
      errors: fieldErrors,
    });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const existing = await Contact.findOne({ _id: id, ownerId });
    if (!existing) {
      res.status(404).json({ message: 'Contact not found.' });
      return;
    }

    const normalized = buildNormalizedContactData(parsed.data, existing);
    const updated = await Contact.findOneAndUpdate(
      { _id: id, ownerId },
      { $set: normalized },
      { new: true, runValidators: true }
    )
      .populate('groups', 'name color')
      .lean();

    if (!updated) {
      res.status(404).json({ message: 'Contact not found.' });
      return;
    }

    const fullName = `${updated.firstName} ${updated.lastName}`.trim();

    // Record granular activities
    if (
      parsed.data.isFavorite !== undefined &&
      parsed.data.isFavorite !== existing.isFavorite
    ) {
      await logContactActivity({
        ownerId,
        contactId: updated._id,
        action: 'favorite_changed',
        summary: parsed.data.isFavorite
          ? 'Marked as favorite'
          : 'Removed from favorites',
      });
    }
    if (
      parsed.data.groups !== undefined &&
      JSON.stringify(existing.groups.map(String).sort()) !==
        JSON.stringify((parsed.data.groups ?? []).slice().sort())
    ) {
      await logContactActivity({
        ownerId,
        contactId: updated._id,
        action: 'group_changed',
        summary: 'Updated group assignments',
      });
    }
    if (
      parsed.data.notes !== undefined &&
      parsed.data.notes.trim() !== (existing.notes ?? '').trim() &&
      parsed.data.notes.trim() !== ''
    ) {
      await logContactActivity({
        ownerId,
        contactId: updated._id,
        action: 'note_added',
        summary: 'Updated contact notes',
      });
    }

    const otherFieldKeys = Object.keys(parsed.data).filter(
      (k) => k !== 'isFavorite' && k !== 'groups' && k !== 'notes'
    );
    if (otherFieldKeys.length > 0) {
      await logContactActivity({
        ownerId,
        contactId: updated._id,
        action: 'updated',
        summary: `Updated ${otherFieldKeys.slice(0, 4).join(', ')}${otherFieldKeys.length > 4 ? ` (+${otherFieldKeys.length - 4})` : ''}`,
      });
    }

    if (parsed.data.birthday !== undefined) {
      await syncBirthdayReminder(
        ownerId,
        updated._id,
        fullName,
        updated.birthday
      );
    }

    res.json({ data: updated });
  } catch (err) {
    const duplicate = formatDuplicateEmailError(err);
    if (duplicate) {
      res.status(duplicate.status).json(duplicate.body);
      return;
    }
    console.error('Error updating contact:', err);
    res.status(500).json({ message: 'Failed to update contact.' });
  }
}

router.put('/:id', handleUpdate);
router.patch('/:id', handleUpdate);

router.post('/:id/restore', async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: 'Invalid contact ID.' });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const restored = await Contact.findOneAndUpdate(
      { _id: id, ownerId, deletedAt: { $ne: null } },
      { $set: { deletedAt: null } },
      { new: true }
    )
      .populate('groups', 'name color')
      .lean();

    if (!restored) {
      res.status(404).json({ message: 'Contact not found in Trash.' });
      return;
    }

    await logContactActivity({
      ownerId,
      contactId: restored._id,
      action: 'restored',
      summary: 'Restored contact from Trash',
    });

    res.json({ data: restored, message: 'Contact restored.' });
  } catch (err) {
    console.error('Error restoring contact:', err);
    res.status(500).json({ message: 'Failed to restore contact.' });
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: 'Invalid contact ID.' });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const permanent = req.query.permanent === 'true';

    if (permanent) {
      const deletedCount = await permanentlyDeleteContacts(ownerId, [id]);
      if (deletedCount === 0) {
        res.status(404).json({ message: 'Contact not found.' });
        return;
      }
      res.json({ message: 'Contact permanently deleted.', id });
      return;
    }

    const softDeleted = await Contact.findOneAndUpdate(
      { _id: id, ownerId, deletedAt: null },
      { $set: { deletedAt: new Date() } },
      { new: true }
    ).lean();

    if (!softDeleted) {
      res.status(404).json({ message: 'Contact not found.' });
      return;
    }

    await logContactActivity({
      ownerId,
      contactId: softDeleted._id,
      action: 'deleted',
      summary: 'Moved contact to Trash',
    });

    res.json({ message: 'Contact moved to Trash.', id });
  } catch (err) {
    console.error('Error deleting contact:', err);
    res.status(500).json({ message: 'Failed to delete contact.' });
  }
});

export default router;
