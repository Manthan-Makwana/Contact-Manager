import { Router, type Response } from 'express';
import type mongoose from 'mongoose';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { Contact } from '../models/Contact.js';
import { ContactGroup } from '../models/ContactGroup.js';
import { Reminder } from '../models/Reminder.js';
import { areNamesSimilar } from '../utils/normalize.js';

const router = Router();
router.use(requireAuth);

function daysUntilNextBirthday(birthday: Date, now: Date): number {
  const currentYear = now.getUTCFullYear();
  const todayUtc = Date.UTC(currentYear, now.getUTCMonth(), now.getUTCDate());
  let next = Date.UTC(
    currentYear,
    birthday.getUTCMonth(),
    birthday.getUTCDate()
  );
  if (next < todayUtc) {
    next = Date.UTC(
      currentYear + 1,
      birthday.getUTCMonth(),
      birthday.getUTCDate()
    );
  }
  return Math.round((next - todayUtc) / (24 * 60 * 60 * 1000));
}

router.get('/overview', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ownerId = req.user!._id;
    const now = new Date();
    const recentCutoff = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const sixMonthsAgo = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)
    );

    const [
      totalContacts,
      favoriteContacts,
      recentlyAddedCount,
      trashCount,
      pendingFollowUps,
      upcomingReminders,
      groups,
      groupAgg,
      categoryAgg,
      monthlyAgg,
      birthdayCandidates,
      dupCandidates,
    ] = await Promise.all([
      Contact.countDocuments({ ownerId, deletedAt: null }),
      Contact.countDocuments({ ownerId, deletedAt: null, isFavorite: true }),
      Contact.countDocuments({
        ownerId,
        deletedAt: null,
        createdAt: { $gte: recentCutoff },
      }),
      Contact.countDocuments({ ownerId, deletedAt: { $ne: null } }),
      Reminder.countDocuments({ ownerId, completed: false }),
      Reminder.find({ ownerId, completed: false })
        .populate('contactId', 'firstName lastName company')
        .sort({ dueAt: 1 })
        .limit(6)
        .lean(),
      ContactGroup.find({ ownerId }).sort({ name: 1 }).lean(),
      Contact.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
        { $match: { ownerId, deletedAt: null } },
        { $unwind: '$groups' },
        { $group: { _id: '$groups', count: { $sum: 1 } } },
      ]),
      Contact.aggregate<{ _id: string; count: number }>([
        { $match: { ownerId, deletedAt: null } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Contact.aggregate<{ _id: { year: number; month: number }; count: number }>([
        {
          $match: {
            ownerId,
            deletedAt: null,
            createdAt: { $gte: sixMonthsAgo },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      Contact.find({ ownerId, deletedAt: null, birthday: { $ne: null } })
        .select('firstName lastName company email birthday')
        .lean(),
      Contact.find({ ownerId, deletedAt: null })
        .select('firstName lastName emails phones')
        .lean(),
    ]);

    // Group distribution
    const groupCounts = new Map<string, number>();
    for (const row of groupAgg) {
      groupCounts.set(String(row._id), row.count);
    }
    const groupDistribution = groups.map((g) => ({
      id: String(g._id),
      name: g.name,
      count: groupCounts.get(String(g._id)) ?? 0,
    }));

    // Monthly contact growth (last 6 calendar months)
    const monthlyMap = new Map<string, number>();
    for (const row of monthlyAgg) {
      monthlyMap.set(`${row._id.year}-${row._id.month}`, row.count);
    }
    const monthlyGrowth: Array<{ label: string; count: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)
      );
      const key = `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}`;
      const label = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      }).format(d);
      monthlyGrowth.push({ label, count: monthlyMap.get(key) ?? 0 });
    }

    // Upcoming birthdays within 30 days
    const upcomingBirthdays = birthdayCandidates
      .map((c) => {
        const daysAway = daysUntilNextBirthday(new Date(c.birthday!), now);
        return {
          _id: String(c._id),
          firstName: c.firstName,
          lastName: c.lastName,
          company: c.company,
          email: c.email,
          birthday: c.birthday,
          daysAway,
        };
      })
      .filter((item) => item.daysAway <= 30)
      .sort((a, b) => a.daysAway - b.daysAway);

    // Duplicate contact pairs count
    let duplicateCount = 0;
    const seenPairs = new Set<string>();
    const emailMap = new Map<string, string[]>();
    const phoneMap = new Map<string, string[]>();

    for (const c of dupCandidates) {
      const id = String(c._id);
      for (const e of c.emails ?? []) {
        if (!e.normalized) continue;
        const list = emailMap.get(e.normalized) ?? [];
        list.push(id);
        emailMap.set(e.normalized, list);
      }
      for (const p of c.phones ?? []) {
        if (!p.normalized) continue;
        const list = phoneMap.get(p.normalized) ?? [];
        list.push(id);
        phoneMap.set(p.normalized, list);
      }
    }

    const addPair = (a: string, b: string) => {
      if (a === b) return;
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (!seenPairs.has(key)) {
        seenPairs.add(key);
        duplicateCount += 1;
      }
    };

    for (const ids of emailMap.values()) {
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) addPair(ids[i], ids[j]);
      }
    }
    for (const ids of phoneMap.values()) {
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) addPair(ids[i], ids[j]);
      }
    }
    if (dupCandidates.length <= 250) {
      for (let i = 0; i < dupCandidates.length; i++) {
        for (let j = i + 1; j < dupCandidates.length; j++) {
          if (
            areNamesSimilar(
              dupCandidates[i].firstName,
              dupCandidates[i].lastName,
              dupCandidates[j].firstName,
              dupCandidates[j].lastName
            )
          ) {
            addPair(String(dupCandidates[i]._id), String(dupCandidates[j]._id));
          }
        }
      }
    }

    res.json({
      stats: {
        totalContacts,
        favoriteContacts,
        recentlyAddedCount,
        trashCount,
        upcomingBirthdaysCount: upcomingBirthdays.length,
        pendingFollowUps,
        duplicateCount,
      },
      upcomingBirthdays,
      upcomingReminders,
      groupDistribution,
      categoryDistribution: categoryAgg.map((c) => ({
        category: c._id || 'Other',
        count: c.count,
      })),
      monthlyGrowth,
    });
  } catch (err) {
    console.error('Analytics overview error:', err);
    res.status(500).json({ message: 'Failed to load dashboard analytics.' });
  }
});

export default router;
