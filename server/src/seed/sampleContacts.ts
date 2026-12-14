import type mongoose from 'mongoose';
import { Contact, type ContactCategory } from '../models/Contact.js';
import { ContactActivity } from '../models/ContactActivity.js';
import { ContactGroup } from '../models/ContactGroup.js';
import { Reminder } from '../models/Reminder.js';
import { buildNormalizedContactData } from '../utils/contactNormalizer.js';

interface SeedContactInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  jobTitle: string;
  category: ContactCategory;
  address: string;
  birthday?: string;
  website?: string;
  socialLinks?: Array<{ platform: string; url: string }>;
  tags: string[];
  groupKey?: 'exec' | 'partners' | 'internal';
  notes: string;
  isFavorite: boolean;
  daysAgo: number;
}

const SAMPLE_CONTACTS: SeedContactInput[] = [
  {
    firstName: 'Claire',
    lastName: 'Vance',
    email: 'claire.vance@northstarlogistics.io',
    phone: '+1 (415) 602-8410',
    company: 'Northstar Logistics',
    jobTitle: 'VP of Procurement',
    category: 'Client',
    address: '548 Market St, Suite 400, San Francisco, CA 94104',
    birthday: '1986-12-20',
    website: 'https://northstarlogistics.io',
    socialLinks: [{ platform: 'LinkedIn', url: 'https://linkedin.com/in/claire-vance' }],
    tags: ['Enterprise', 'Q4-Rollout'],
    groupKey: 'exec',
    notes: 'Primary executive sponsor for the Q4 supply-chain integration rollout. Prefers concise weekly status summaries on Tuesday mornings.',
    isFavorite: true,
    daysAgo: 2,
  },
  {
    firstName: 'Marcus',
    lastName: 'Lindqvist',
    email: 'm.lindqvist@kestrelcloud.com',
    phone: '+1 (212) 489-1920',
    company: 'Kestrel Cloud',
    jobTitle: 'Director of Infrastructure',
    category: 'Partner',
    address: '350 Fifth Ave, Floor 28, New York, NY 10118',
    birthday: '1989-01-04',
    website: 'https://kestrelcloud.com',
    socialLinks: [{ platform: 'GitHub', url: 'https://github.com/mlindqvist' }],
    tags: ['SSO', 'Security'],
    groupKey: 'partners',
    notes: 'Technical lead for joint SSO and webhook compliance review.',
    isFavorite: true,
    daysAgo: 4,
  },
  {
    firstName: 'Nadia',
    lastName: 'Okafor',
    email: 'nadia.okafor@meridianhealth.org',
    phone: '+1 (312) 774-0391',
    company: 'Meridian Health Systems',
    jobTitle: 'Chief Information Security Officer',
    category: 'Client',
    address: '233 S Wacker Dr, Chicago, IL 60606',
    tags: ['SOC2', 'Healthcare'],
    groupKey: 'exec',
    notes: 'Completed SOC 2 Type II security questionnaire. Annual renewal scheduled for November.',
    isFavorite: true,
    daysAgo: 5,
  },
  {
    firstName: 'Henrik',
    lastName: 'Solberg',
    email: 'henrik@solbergdesign.co',
    phone: '+1 (206) 519-4428',
    company: 'Solberg Industrial',
    jobTitle: 'Head of Product Operations',
    category: 'Vendor',
    address: '1201 Third Ave, Seattle, WA 98101',
    tags: ['Hardware'],
    notes: 'Handles hardware fulfillment and warehouse barcode terminal leases.',
    isFavorite: false,
    daysAgo: 8,
  },
  {
    firstName: 'Priya',
    lastName: 'Natarajan',
    email: 'priya.n@vergeanalytics.ai',
    phone: '+1 (650) 391-7720',
    company: 'Verge Analytics',
    jobTitle: 'Principal Solutions Architect',
    category: 'Partner',
    address: '2100 Geng Rd, Palo Alto, CA 94303',
    tags: ['Data', 'Integrations'],
    groupKey: 'partners',
    notes: 'Collaborating on data warehouse export connectors for enterprise tier.',
    isFavorite: false,
    daysAgo: 1,
  },
  {
    firstName: 'Daniel',
    lastName: 'Kowalski',
    email: 'dkowalski@foundryfinancial.com',
    phone: '+1 (617) 842-6105',
    company: 'Foundry Financial',
    jobTitle: 'Senior Counsel, Commercial',
    category: 'Client',
    address: '100 Federal St, Boston, MA 02110',
    tags: ['Legal', 'MSA'],
    groupKey: 'exec',
    notes: 'Reviewed MSA addendum and DPA terms. Keep copied on all contract amendments.',
    isFavorite: false,
    daysAgo: 12,
  },
  {
    firstName: 'Elena',
    lastName: 'Rostova',
    email: 'elena.rostova@contactx.io',
    phone: '+1 (415) 890-3144',
    company: 'ContactX',
    jobTitle: 'Staff Product Designer',
    category: 'Team',
    address: '548 Market St, San Francisco, CA 94104',
    tags: ['Design'],
    groupKey: 'internal',
    notes: 'Internal design systems lead.',
    isFavorite: true,
    daysAgo: 18,
  },
  {
    firstName: 'Thomas',
    lastName: 'Bauer',
    email: 't.bauer@alpinemanufacturing.de',
    phone: '+49 89 4120 7781',
    company: 'Alpine Manufacturing GmbH',
    jobTitle: 'IT Operations Manager',
    category: 'Lead',
    address: 'Maximilianstraße 35, 80539 München, Germany',
    tags: ['EMEA', 'Evaluation'],
    notes: 'Evaluating 250-seat deployment across Munich and Stuttgart facilities.',
    isFavorite: false,
    daysAgo: 3,
  },
  {
    firstName: 'Hannah',
    lastName: 'Alvarez',
    email: 'halvarez@redwoodcapital.com',
    phone: '+1 (415) 318-9942',
    company: 'Redwood Capital Partners',
    jobTitle: 'Operating Partner',
    category: 'Client',
    address: '2800 Sand Hill Rd, Menlo Park, CA 94025',
    tags: ['Advisory'],
    groupKey: 'exec',
    notes: 'Portfolio companies interested in standardized directory sync.',
    isFavorite: false,
    daysAgo: 21,
  },
  {
    firstName: 'Samuel',
    lastName: 'Chen',
    email: 'samuel.chen@cobaltpayments.com',
    phone: '+1 (512) 640-2855',
    company: 'Cobalt Payments',
    jobTitle: 'Engineering Manager',
    category: 'Lead',
    address: '600 Congress Ave, Austin, TX 78701',
    tags: ['API', 'Sandbox'],
    notes: 'Requested API rate limit documentation and sandbox credentials.',
    isFavorite: false,
    daysAgo: 6,
  },
  {
    firstName: 'Rachel',
    lastName: 'Goldstein',
    email: 'rachel@clearledger.io',
    phone: '+1 (212) 934-5501',
    company: 'ClearLedger',
    jobTitle: 'Controller',
    category: 'Vendor',
    address: '140 Broadway, New York, NY 10005',
    tags: ['Finance'],
    notes: 'External audit and quarterly tax compliance advisor.',
    isFavorite: false,
    daysAgo: 27,
  },
  {
    firstName: 'Owen',
    lastName: 'Gallagher',
    email: 'owen.gallagher@contactx.io',
    phone: '+1 (415) 890-3199',
    company: 'ContactX',
    jobTitle: 'Enterprise Account Executive',
    category: 'Team',
    address: '548 Market St, San Francisco, CA 94104',
    tags: ['Sales'],
    groupKey: 'internal',
    notes: 'Covers North America East and EMEA strategic accounts.',
    isFavorite: false,
    daysAgo: 34,
  },
  {
    firstName: 'Mei-Ling',
    lastName: 'Tan',
    email: 'meiling.tan@pacificgrid.sg',
    phone: '+65 6789 4412',
    company: 'Pacific Grid Energy',
    jobTitle: 'Head of Digital Workplace',
    category: 'Client',
    address: '8 Marina View, Asia Square Tower 1, Singapore 018960',
    tags: ['APAC', 'Enterprise'],
    groupKey: 'exec',
    notes: 'APAC flagship account. Timezone GMT+8; schedule calls before 10:00 AM SGT or after 4:00 PM PST.',
    isFavorite: true,
    daysAgo: 9,
  },
  {
    firstName: 'Lucas',
    lastName: 'Moreau',
    email: 'l.moreau@ateliermercer.fr',
    phone: '+33 1 42 68 55 10',
    company: 'Atelier Mercer',
    jobTitle: 'Managing Director',
    category: 'Partner',
    address: '24 Rue du Faubourg Saint-Honoré, 75008 Paris, France',
    tags: ['EMEA'],
    groupKey: 'partners',
    notes: 'Regional implementation partner for Benelux and France.',
    isFavorite: false,
    daysAgo: 40,
  },
  {
    firstName: 'Amara',
    lastName: 'Mensah',
    email: 'amara.mensah@harborfreightline.com',
    phone: '+1 (404) 552-8834',
    company: 'Harbor Freightline',
    jobTitle: 'VP of Customer Experience',
    category: 'Lead',
    address: '191 Peachtree St NE, Atlanta, GA 30303',
    tags: ['Inbound', 'Migration'],
    notes: 'Warm inbound from enterprise webinar. Needs multi-region CSV import support.',
    isFavorite: false,
    daysAgo: 0,
  },
  {
    firstName: 'Jonathan',
    lastName: 'Hayes',
    email: 'jhayes@summitlegal.com',
    phone: '+1 (303) 741-6620',
    company: 'Summit Legal Group',
    jobTitle: 'Managing Partner',
    category: 'Other',
    address: '1700 Lincoln St, Denver, CO 80203',
    tags: ['Legal'],
    notes: 'Outside IP and trademark counsel.',
    isFavorite: false,
    daysAgo: 45,
  },
];

export async function seedContactsForUser(
  ownerId: mongoose.Types.ObjectId,
  force = false
): Promise<number> {
  if (force) {
    await Promise.all([
      Contact.deleteMany({ ownerId }),
      ContactGroup.deleteMany({ ownerId }),
      Reminder.deleteMany({ ownerId }),
      ContactActivity.deleteMany({ ownerId }),
    ]);
  } else {
    const existingCount = await Contact.countDocuments({ ownerId });
    if (existingCount > 0) return 0;
  }

  const [execGroup, partnersGroup, internalGroup] = await Promise.all([
    ContactGroup.findOneAndUpdate(
      { ownerId, name: 'Executive Sponsors' },
      { $setOnInsert: { ownerId, name: 'Executive Sponsors', description: 'Key enterprise decision makers' } },
      { upsert: true, new: true }
    ),
    ContactGroup.findOneAndUpdate(
      { ownerId, name: 'Strategic Partners' },
      { $setOnInsert: { ownerId, name: 'Strategic Partners', description: 'Integration and channel partners' } },
      { upsert: true, new: true }
    ),
    ContactGroup.findOneAndUpdate(
      { ownerId, name: 'Internal Team' },
      { $setOnInsert: { ownerId, name: 'Internal Team', description: 'ContactX team members' } },
      { upsert: true, new: true }
    ),
  ]);

  const groupMap = {
    exec: [execGroup._id],
    partners: [partnersGroup._id],
    internal: [internalGroup._id],
  };

  const now = Date.now();
  const docs = SAMPLE_CONTACTS.map(({ daysAgo, groupKey, ...rest }) => {
    const createdAt = new Date(now - daysAgo * 24 * 60 * 60 * 1000);
    const normalized = buildNormalizedContactData(rest);
    return {
      ...normalized,
      ownerId,
      groups: groupKey ? groupMap[groupKey] : [],
      createdAt,
      updatedAt: createdAt,
    };
  });

  const inserted = await Contact.insertMany(docs, { ordered: false });

  if (inserted[0]) {
    await Reminder.create({
      ownerId,
      contactId: inserted[0]._id,
      title: 'Send Q4 integration summary to Claire Vance',
      type: 'follow_up',
      dueAt: new Date(now + 2 * 24 * 60 * 60 * 1000),
      notes: 'Include rollout milestones and SSO readiness checklist.',
    });
  }

  return inserted.length;
}
