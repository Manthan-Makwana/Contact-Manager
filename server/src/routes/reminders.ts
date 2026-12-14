import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { Contact } from '../models/Contact.js';
import { Reminder, REMINDER_TYPES } from '../models/Reminder.js';

const router = Router();
router.use(requireAuth);

const reminderSchema = z.object({
  contactId: z.string().trim().nullable().optional(),
  title: z
    .string()
    .trim()
    .min(1, 'Reminder title is required')
    .max(140, 'Title must be 140 characters or less'),
  type: z.enum(REMINDER_TYPES).default('follow_up'),
  dueAt: z.string().trim().min(1, 'Due date and time is required'),
  notes: z.string().trim().max(1000).optional().default(''),
  recurringAnnual: z.boolean().optional().default(false),
});

const reminderUpdateSchema = reminderSchema.partial().extend({
  completed: z.boolean().optional(),
});

router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ownerId = req.user!._id;
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const now = new Date();

    const query: Record<string, unknown> = { ownerId };
    if (status === 'completed') {
      query.completed = true;
    } else if (status === 'overdue') {
      query.completed = false;
      query.dueAt = { $lt: now };
    } else if (status === 'upcoming') {
      query.completed = false;
      query.dueAt = { $gte: now };
    } else if (status === 'pending') {
      query.completed = false;
    }

    const [reminders, overdueCount, upcomingCount, completedCount] =
      await Promise.all([
        Reminder.find(query)
          .populate('contactId', 'firstName lastName email company avatarUrl')
          .sort({ completed: 1, dueAt: 1 })
          .lean(),
        Reminder.countDocuments({ ownerId, completed: false, dueAt: { $lt: now } }),
        Reminder.countDocuments({ ownerId, completed: false, dueAt: { $gte: now } }),
        Reminder.countDocuments({ ownerId, completed: true }),
      ]);

    res.json({
      data: reminders,
      counts: {
        overdue: overdueCount,
        upcoming: upcomingCount,
        completed: completedCount,
        pending: overdueCount + upcomingCount,
      },
    });
  } catch (err) {
    console.error('Error listing reminders:', err);
    res.status(500).json({ message: 'Failed to load reminders.' });
  }
});

router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const parsed = reminderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message ?? 'Invalid reminder data.',
    });
    return;
  }

  const dueAt = new Date(parsed.data.dueAt);
  if (Number.isNaN(dueAt.getTime())) {
    res.status(400).json({ message: 'Invalid reminder date and time.' });
    return;
  }

  try {
    const ownerId = req.user!._id;
    let contactObjectId: mongoose.Types.ObjectId | null = null;
    if (parsed.data.contactId) {
      if (!mongoose.Types.ObjectId.isValid(parsed.data.contactId)) {
        res.status(400).json({ message: 'Invalid contact ID.' });
        return;
      }
      const contact = await Contact.findOne({
        _id: parsed.data.contactId,
        ownerId,
        deletedAt: null,
      }).lean();
      if (!contact) {
        res.status(404).json({ message: 'Linked contact not found.' });
        return;
      }
      contactObjectId = contact._id;
    }

    const created = await Reminder.create({
      ownerId,
      contactId: contactObjectId,
      title: parsed.data.title,
      type: parsed.data.type,
      dueAt,
      notes: parsed.data.notes,
      recurringAnnual:
        parsed.data.type === 'birthday' ? true : parsed.data.recurringAnnual,
    });

    const populated = await Reminder.findById(created._id)
      .populate('contactId', 'firstName lastName email company avatarUrl')
      .lean();

    res.status(201).json({ data: populated });
  } catch (err) {
    console.error('Error creating reminder:', err);
    res.status(500).json({ message: 'Failed to create reminder.' });
  }
});

router.patch('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: 'Invalid reminder ID.' });
    return;
  }

  const parsed = reminderUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message ?? 'Invalid reminder update.',
    });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const existing = await Reminder.findOne({ _id: id, ownerId });
    if (!existing) {
      res.status(404).json({ message: 'Reminder not found.' });
      return;
    }

    if (parsed.data.title !== undefined) existing.title = parsed.data.title;
    if (parsed.data.type !== undefined) existing.type = parsed.data.type;
    if (parsed.data.notes !== undefined) existing.notes = parsed.data.notes;
    if (parsed.data.recurringAnnual !== undefined) {
      existing.recurringAnnual = parsed.data.recurringAnnual;
    }
    if (parsed.data.dueAt !== undefined) {
      const due = new Date(parsed.data.dueAt);
      if (Number.isNaN(due.getTime())) {
        res.status(400).json({ message: 'Invalid date and time.' });
        return;
      }
      existing.dueAt = due;
    }

    if (parsed.data.completed !== undefined) {
      existing.completed = parsed.data.completed;
      existing.completedAt = parsed.data.completed ? new Date() : null;

      // If completing an annual recurring reminder, schedule next year's occurrence automatically
      if (parsed.data.completed && existing.recurringAnnual) {
        const nextYearDue = new Date(existing.dueAt);
        nextYearDue.setFullYear(nextYearDue.getFullYear() + 1);
        await Reminder.create({
          ownerId,
          contactId: existing.contactId,
          title: existing.title,
          type: existing.type,
          dueAt: nextYearDue,
          notes: existing.notes,
          recurringAnnual: true,
          completed: false,
        });
      }
    }

    await existing.save();

    const populated = await Reminder.findById(existing._id)
      .populate('contactId', 'firstName lastName email company avatarUrl')
      .lean();

    res.json({ data: populated });
  } catch (err) {
    console.error('Error updating reminder:', err);
    res.status(500).json({ message: 'Failed to update reminder.' });
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: 'Invalid reminder ID.' });
    return;
  }

  try {
    const deleted = await Reminder.findOneAndDelete({
      _id: id,
      ownerId: req.user!._id,
    }).lean();

    if (!deleted) {
      res.status(404).json({ message: 'Reminder not found.' });
      return;
    }

    res.json({ message: 'Reminder deleted.', id });
  } catch (err) {
    console.error('Error deleting reminder:', err);
    res.status(500).json({ message: 'Failed to delete reminder.' });
  }
});

export default router;
