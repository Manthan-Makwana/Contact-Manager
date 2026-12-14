import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { Contact } from '../models/Contact.js';
import { ContactGroup } from '../models/ContactGroup.js';
import { logContactActivity } from '../utils/activityLogger.js';

const router = Router();
router.use(requireAuth);

const groupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Group name is required')
    .max(60, 'Group name must be 60 characters or less'),
  description: z.string().trim().max(200).optional().default(''),
  color: z.string().trim().max(24).optional().default('#52525B'),
});

const bulkAssignSchema = z.object({
  contactIds: z.array(z.string().trim().min(1)).min(1).max(200),
  groupId: z.string().trim().min(1),
  action: z.enum(['add', 'remove']).default('add'),
});

router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ownerId = req.user!._id;
    const [groups, counts] = await Promise.all([
      ContactGroup.find({ ownerId }).sort({ name: 1 }).lean(),
      Contact.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        { $match: { ownerId, deletedAt: null } },
        { $unwind: '$groups' },
        { $group: { _id: '$groups', count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map<string, number>();
    for (const row of counts) {
      countMap.set(String(row._id), row.count);
    }

    const enriched = groups.map((g) => ({
      ...g,
      contactCount: countMap.get(String(g._id)) ?? 0,
    }));

    res.json({ data: enriched });
  } catch (err) {
    console.error('Error listing groups:', err);
    res.status(500).json({ message: 'Failed to load groups.' });
  }
});

router.get('/tags', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ownerId = req.user!._id;
    const tagStats = await Contact.aggregate<{ _id: string; count: number }>([
      { $match: { ownerId, deletedAt: null } },
      { $unwind: '$tags' },
      { $group: { _id: '$tags', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]);

    res.json({
      data: tagStats.map((t) => ({ name: t._id, count: t.count })),
    });
  } catch (err) {
    console.error('Error listing tags:', err);
    res.status(500).json({ message: 'Failed to load tags.' });
  }
});

router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const parsed = groupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message ?? 'Invalid group data.',
    });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const existing = await ContactGroup.findOne({
      ownerId,
      name: new RegExp(`^${parsed.data.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    }).lean();

    if (existing) {
      res.status(409).json({ message: 'A group with this name already exists.' });
      return;
    }

    const group = await ContactGroup.create({
      ownerId,
      ...parsed.data,
    });

    res.status(201).json({
      data: { ...group.toObject(), contactCount: 0 },
    });
  } catch (err) {
    console.error('Error creating group:', err);
    res.status(500).json({ message: 'Failed to create group.' });
  }
});

router.patch('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: 'Invalid group ID.' });
    return;
  }

  const parsed = groupSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message ?? 'Invalid group data.',
    });
    return;
  }

  try {
    const ownerId = req.user!._id;
    if (parsed.data.name) {
      const duplicate = await ContactGroup.findOne({
        ownerId,
        _id: { $ne: id },
        name: new RegExp(`^${parsed.data.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      }).lean();
      if (duplicate) {
        res.status(409).json({ message: 'A group with this name already exists.' });
        return;
      }
    }

    const updated = await ContactGroup.findOneAndUpdate(
      { _id: id, ownerId },
      { $set: parsed.data },
      { new: true }
    ).lean();

    if (!updated) {
      res.status(404).json({ message: 'Group not found.' });
      return;
    }

    const count = await Contact.countDocuments({
      ownerId,
      deletedAt: null,
      groups: updated._id,
    });

    res.json({ data: { ...updated, contactCount: count } });
  } catch (err) {
    console.error('Error updating group:', err);
    res.status(500).json({ message: 'Failed to update group.' });
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ message: 'Invalid group ID.' });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const deleted = await ContactGroup.findOneAndDelete({
      _id: id,
      ownerId,
    }).lean();

    if (!deleted) {
      res.status(404).json({ message: 'Group not found.' });
      return;
    }

    await Contact.updateMany(
      { ownerId, groups: deleted._id },
      { $pull: { groups: deleted._id } }
    );

    res.json({ message: 'Group deleted.', id });
  } catch (err) {
    console.error('Error deleting group:', err);
    res.status(500).json({ message: 'Failed to delete group.' });
  }
});

router.post('/bulk-assign', async (req: AuthenticatedRequest, res: Response) => {
  const parsed = bulkAssignSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message ?? 'Invalid bulk group request.',
    });
    return;
  }

  const { contactIds, groupId, action } = parsed.data;
  if (!mongoose.Types.ObjectId.isValid(groupId)) {
    res.status(400).json({ message: 'Invalid group ID.' });
    return;
  }

  const validContactIds = contactIds.filter((id) =>
    mongoose.Types.ObjectId.isValid(id)
  );
  if (validContactIds.length === 0) {
    res.status(400).json({ message: 'No valid contact IDs provided.' });
    return;
  }

  try {
    const ownerId = req.user!._id;
    const group = await ContactGroup.findOne({ _id: groupId, ownerId }).lean();
    if (!group) {
      res.status(404).json({ message: 'Group not found.' });
      return;
    }

    const updateOp =
      action === 'add'
        ? { $addToSet: { groups: group._id } }
        : { $pull: { groups: group._id } };

    const result = await Contact.updateMany(
      { _id: { $in: validContactIds }, ownerId, deletedAt: null },
      updateOp
    );

    await Promise.all(
      validContactIds.map((cid) =>
        logContactActivity({
          ownerId,
          contactId: cid,
          action: 'group_changed',
          summary:
            action === 'add'
              ? `Added to group "${group.name}"`
              : `Removed from group "${group.name}"`,
          metadata: { groupId: String(group._id), groupName: group.name, action },
        })
      )
    );

    res.json({
      message:
        action === 'add'
          ? `Assigned ${result.modifiedCount} contact(s) to ${group.name}.`
          : `Removed ${result.modifiedCount} contact(s) from ${group.name}.`,
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    console.error('Error bulk assigning group:', err);
    res.status(500).json({ message: 'Failed to update contact groups.' });
  }
});

export default router;
