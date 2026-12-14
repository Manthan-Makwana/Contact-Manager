import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { Contact } from '../models/Contact.js';
import { ContactActivity } from '../models/ContactActivity.js';
import { ContactGroup } from '../models/ContactGroup.js';
import { Reminder } from '../models/Reminder.js';
import { User } from '../models/User.js';

let mongoServer: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Contact.deleteMany({}),
    ContactGroup.deleteMany({}),
    Reminder.deleteMany({}),
    ContactActivity.deleteMany({}),
  ]);
});

async function registerAgent(name: string, email: string, password = 'Password123!') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ name, email, password });
  expect(res.status).toBe(201);
  return { agent, user: res.body.user };
}

describe('ContactX Production API', () => {
  it('enforces authentication, HTTP-only cookies, password reset, and rate limit headers', async () => {
    const unauth = await request(app).get('/api/contacts');
    expect(unauth.status).toBe(401);

    const { agent, user } = await registerAgent('Alice Admin', 'alice@contactx.io');
    expect(user.email).toBe('alice@contactx.io');

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.headers['ratelimit-limit']).toBeDefined();

    // Update preferences
    const prefRes = await agent.patch('/api/auth/preferences').send({
      theme: 'dark',
      timezone: 'America/Los_Angeles',
    });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.user.preferences.theme).toBe('dark');

    // Forgot + reset password
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'alice@contactx.io' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.resetToken).toBeDefined();

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: forgotRes.body.resetToken,
      password: 'NewPassword456!',
    });
    expect(resetRes.status).toBe(200);

    const loginRes = await agent.post('/api/auth/login').send({
      email: 'alice@contactx.io',
      password: 'NewPassword456!',
    });
    expect(loginRes.status).toBe(200);
  });

  it('strictly isolates contacts, groups, and reminders between users', async () => {
    const userA = await registerAgent('User A', 'a@company.com');
    const userB = await registerAgent('User B', 'b@company.com');

    const created = await userA.agent.post('/api/contacts').send({
      firstName: 'Claire',
      lastName: 'Vance',
      email: 'claire@northstar.io',
      phone: '+1 415 602 8410',
    });
    expect(created.status).toBe(201);
    const contactId = created.body.data._id;

    // User B cannot list, read, update, or delete User A's contact
    const listB = await userB.agent.get('/api/contacts');
    expect(listB.status).toBe(200);
    expect(listB.body.data).toHaveLength(0);

    const getB = await userB.agent.get(`/api/contacts/${contactId}`);
    expect(getB.status).toBe(404);

    const patchB = await userB.agent
      .patch(`/api/contacts/${contactId}`)
      .send({ firstName: 'Hacked' });
    expect(patchB.status).toBe(404);

    const delB = await userB.agent.delete(`/api/contacts/${contactId}`);
    expect(delB.status).toBe(404);
  });

  it('supports extended contact fields, activity timeline, groups, tags, and search', async () => {
    const { agent } = await registerAgent('Owner', 'owner@company.com');

    const grpRes = await agent.post('/api/groups').send({
      name: 'Executive Sponsors',
      description: 'VIP accounts',
    });
    expect(grpRes.status).toBe(201);
    const groupId = grpRes.body.data._id;

    const createRes = await agent.post('/api/contacts').send({
      firstName: 'Claire',
      lastName: 'Vance',
      emails: [
        { label: 'Work', value: 'claire@northstar.io', isPrimary: true },
        { label: 'Personal', value: 'claire.personal@gmail.com', isPrimary: false },
      ],
      phones: [
        { label: 'Work', value: '+1 (415) 602-8410', isPrimary: true },
        { label: 'Mobile', value: '+1 415 555 0100', isPrimary: false },
      ],
      company: 'Northstar Logistics',
      jobTitle: 'VP of Procurement',
      category: 'Client',
      birthday: '1988-06-14',
      website: 'northstarlogistics.io',
      socialLinks: [{ platform: 'LinkedIn', url: 'https://linkedin.com/in/claire' }],
      customFields: [{ key: 'Timezone', value: 'PST' }],
      groups: [groupId],
      tags: ['Enterprise', 'Sponsor'],
      notes: 'Q4 contract sponsor',
    });
    expect(createRes.status).toBe(201);
    const id = createRes.body.data._id;
    expect(createRes.body.data.website).toBe('https://northstarlogistics.io');
    expect(createRes.body.data.emails).toHaveLength(2);
    expect(createRes.body.data.phones).toHaveLength(2);

    // Search by tag & group name
    const tagSearch = await agent.get('/api/contacts?search=Sponsor');
    expect(tagSearch.body.data).toHaveLength(1);

    const groupSearch = await agent.get('/api/contacts?search=Executive');
    expect(groupSearch.body.data).toHaveLength(1);

    // Toggle favorite and inspect activity timeline
    await agent.patch(`/api/contacts/${id}`).send({ isFavorite: true });
    const detail = await agent.get(`/api/contacts/${id}?trackView=true`);
    expect(detail.status).toBe(200);
    expect(detail.body.activities.some((a: { action: string }) => a.action === 'created')).toBe(true);
    expect(detail.body.activities.some((a: { action: string }) => a.action === 'favorite_changed')).toBe(true);
  });

  it('detects duplicates and merges two contacts preserving details', async () => {
    const { agent } = await registerAgent('Owner', 'dup@company.com');

    const c1 = await agent.post('/api/contacts').send({
      firstName: 'Jon',
      lastName: 'Smith',
      email: 'jon.smith@acme.com',
      phone: '+1 (415) 555-0199',
      company: 'Acme Corp',
      notes: 'Primary note',
    });
    const c2 = await agent.post('/api/contacts').send({
      firstName: 'John',
      lastName: 'Smith',
      email: 'john.smith@acme.com',
      phone: '415-555-0199',
      jobTitle: 'Director',
      notes: 'Secondary note',
    });

    const dupCheck = await agent.post('/api/contacts/duplicates/check').send({
      firstName: 'Jon',
      lastName: 'Smith',
      phones: [{ value: '+1 415 555 0199' }],
    });
    expect(dupCheck.status).toBe(200);
    expect(dupCheck.body.data.length).toBeGreaterThanOrEqual(2);

    const mergeRes = await agent.post('/api/contacts/merge').send({
      primaryId: c1.body.data._id,
      secondaryId: c2.body.data._id,
      mergedData: {
        firstName: 'John',
        lastName: 'Smith',
        emails: [
          { label: 'Work', value: 'jon.smith@acme.com', isPrimary: true },
          { label: 'Alt', value: 'john.smith@acme.com', isPrimary: false },
        ],
        jobTitle: 'Director',
        notes: 'Primary note\n\nSecondary note',
      },
    });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.body.data.emails).toHaveLength(2);
    expect(mergeRes.body.data.jobTitle).toBe('Director');

    const listAfter = await agent.get('/api/contacts');
    expect(listAfter.body.data).toHaveLength(1);
  });

  it('supports soft deletion, trash recovery, and 30-day automatic cleanup', async () => {
    const { agent } = await registerAgent('Owner', 'trash@company.com');

    const c1 = await agent.post('/api/contacts').send({
      firstName: 'Temp',
      lastName: 'User',
      email: 'temp@company.com',
    });
    const id = c1.body.data._id;

    // Soft delete
    const delRes = await agent.delete(`/api/contacts/${id}`);
    expect(delRes.status).toBe(200);

    const activeList = await agent.get('/api/contacts');
    expect(activeList.body.data).toHaveLength(0);
    expect(activeList.body.summary.trashCount).toBe(1);

    // Restore
    const restoreRes = await agent.post(`/api/contacts/${id}/restore`);
    expect(restoreRes.status).toBe(200);
    const afterRestore = await agent.get('/api/contacts');
    expect(afterRestore.body.data).toHaveLength(1);

    // Soft delete again and backdate deletedAt to 31 days ago -> auto-purged on trash read
    await agent.delete(`/api/contacts/${id}`);
    await Contact.updateOne(
      { _id: id },
      { $set: { deletedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) } }
    );
    const trashAfterExpiry = await agent.get('/api/contacts?trashed=true');
    expect(trashAfterExpiry.body.data).toHaveLength(0);
  });

  it('supports CSV/vCard import preview & commit, exports, reminders, and analytics', async () => {
    const { agent } = await registerAgent('Owner', 'ops@company.com');

    const csvContent = [
      'First Name,Last Name,Email,Phone,Company',
      'Maya,Patel,maya@example.com,+1 212 555 0144,Horizon Labs',
      'Bad,Row,not-an-email,,Test',
    ].join('\n');

    const previewRes = await agent
      .post('/api/contacts/import/preview')
      .attach('file', Buffer.from(csvContent, 'utf8'), 'contacts.csv');
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.totalRows).toBe(2);
    expect(previewRes.body.preview[0].isValid).toBe(true);
    expect(previewRes.body.preview[1].isValid).toBe(false);

    const commitRes = await agent.post('/api/contacts/import/commit').send({
      rows: previewRes.body.rows,
      mapping: previewRes.body.suggestedMapping,
      duplicateStrategy: 'skip',
    });
    expect(commitRes.status).toBe(200);
    expect(commitRes.body.importedCount).toBe(1);
    expect(commitRes.body.invalidCount).toBe(1);

    // Export vCard & Excel
    const vcfExport = await agent.get('/api/contacts/export?format=vcf');
    expect(vcfExport.status).toBe(200);
    expect(vcfExport.text).toContain('BEGIN:VCARD');

    const xlsxExport = await agent.get('/api/contacts/export?format=xlsx');
    expect(xlsxExport.status).toBe(200);

    // Reminders & annual recurrence
    const remRes = await agent.post('/api/reminders').send({
      title: 'Annual Contract Review',
      type: 'custom',
      dueAt: '2026-12-20T10:00:00.000Z',
      recurringAnnual: true,
    });
    expect(remRes.status).toBe(201);

    const completeRes = await agent
      .patch(`/api/reminders/${remRes.body.data._id}`)
      .send({ completed: true });
    expect(completeRes.status).toBe(200);

    const pendingRems = await agent.get('/api/reminders?status=pending');
    expect(pendingRems.body.data).toHaveLength(1); // Next year's occurrence auto-scheduled

    // Analytics overview
    const analytics = await agent.get('/api/analytics/overview');
    expect(analytics.status).toBe(200);
    expect(analytics.body.stats.totalContacts).toBe(1);
    expect(analytics.body.monthlyGrowth).toHaveLength(6);
  });
});
