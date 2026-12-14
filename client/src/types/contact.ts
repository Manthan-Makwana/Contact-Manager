export const CONTACT_CATEGORIES = [
  'Client',
  'Partner',
  'Vendor',
  'Team',
  'Lead',
  'Other',
] as const;

export type ContactCategory = (typeof CONTACT_CATEGORIES)[number];

export type ThemeMode = 'light' | 'dark' | 'system';

export interface PhoneEntry {
  label: string;
  value: string;
  normalized?: string;
  isPrimary: boolean;
}

export interface EmailEntry {
  label: string;
  value: string;
  normalized?: string;
  isPrimary: boolean;
}

export interface AddressEntry {
  label: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  formatted: string;
}

export interface SocialLinkEntry {
  platform: string;
  url: string;
}

export interface CustomFieldEntry {
  key: string;
  value: string;
}

export interface ContactGroupRef {
  _id: string;
  name: string;
  color?: string;
}

export interface ContactGroup extends ContactGroupRef {
  description: string;
  contactCount: number;
  createdAt?: string;
}

export interface Contact {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  emails?: EmailEntry[];
  phone: string;
  phones?: PhoneEntry[];
  company: string;
  jobTitle: string;
  category: ContactCategory;
  address: string;
  addresses?: AddressEntry[];
  avatarUrl?: string;
  birthday?: string | null;
  website?: string;
  socialLinks?: SocialLinkEntry[];
  customFields?: CustomFieldEntry[];
  groups?: ContactGroupRef[];
  tags?: string[];
  notes: string;
  isFavorite: boolean;
  deletedAt?: string | null;
  lastViewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContactFormValues {
  firstName: string;
  lastName: string;
  emails: EmailEntry[];
  phones: PhoneEntry[];
  company: string;
  jobTitle: string;
  category: ContactCategory;
  addresses: AddressEntry[];
  birthday: string;
  website: string;
  socialLinks: SocialLinkEntry[];
  customFields: CustomFieldEntry[];
  groups: string[];
  tags: string[];
  notes: string;
  isFavorite: boolean;
}

export interface DirectorySummary {
  allCount: number;
  favoritesCount: number;
  recentCount: number;
  trashCount: number;
  categoryCounts: Record<string, number>;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ContactsListResponse {
  data: Contact[];
  pagination: PaginationMeta;
  summary: DirectorySummary;
}

export type NavSection =
  | 'dashboard'
  | 'all'
  | 'favorites'
  | 'categories'
  | 'groups'
  | 'recent'
  | 'recently-viewed'
  | 'reminders'
  | 'trash'
  | 'settings';

export type SortField =
  | 'firstName'
  | 'company'
  | 'category'
  | 'createdAt'
  | 'updatedAt';
export type SortOrder = 'asc' | 'desc';

export type TableColumnId =
  | 'name'
  | 'email'
  | 'phone'
  | 'company'
  | 'category'
  | 'groups'
  | 'favorite';

export interface UserPreferences {
  theme: ThemeMode;
  defaultCountryCode: string;
  timezone: string;
  notifications: {
    birthdayReminders: boolean;
    followUpReminders: boolean;
    emailDigest: boolean;
  };
  tableColumns: string[];
  viewMode: 'list' | 'grid';
  defaultPageSize: number;
  showJobTitleInTable: boolean;
  savedFilters?: {
    sortBy?: string;
    sortOrder?: string;
    category?: string;
  };
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  preferences: UserPreferences;
  createdAt?: string;
}

export interface ContactActivity {
  _id: string;
  contactId: string;
  action:
    | 'created'
    | 'updated'
    | 'group_changed'
    | 'favorite_changed'
    | 'note_added'
    | 'deleted'
    | 'restored'
    | 'merged';
  summary: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface Reminder {
  _id: string;
  contactId: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    company?: string;
    avatarUrl?: string;
  } | null;
  title: string;
  type: 'birthday' | 'follow_up' | 'custom';
  dueAt: string;
  notes: string;
  recurringAnnual: boolean;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}

export interface DuplicateMatch {
  contact: Contact;
  reasons: string[];
  score: number;
}

export interface DuplicatePair {
  primary: Contact;
  secondary: Contact;
  reasons: string[];
}

export interface AnalyticsOverview {
  stats: {
    totalContacts: number;
    favoriteContacts: number;
    recentlyAddedCount: number;
    trashCount: number;
    upcomingBirthdaysCount: number;
    pendingFollowUps: number;
    duplicateCount: number;
  };
  upcomingBirthdays: Array<{
    _id: string;
    firstName: string;
    lastName: string;
    company: string;
    email: string;
    birthday: string;
    daysAway: number;
  }>;
  upcomingReminders: Reminder[];
  groupDistribution: Array<{ id: string; name: string; count: number }>;
  categoryDistribution: Array<{ category: string; count: number }>;
  monthlyGrowth: Array<{ label: string; count: number }>;
}

export interface ImportPreviewResponse {
  fileName: string;
  totalRows: number;
  headers: string[];
  targetFields: string[];
  suggestedMapping: Record<string, string>;
  rows: Record<string, string>[];
  preview: Array<{
    rowIndex: number;
    raw: Record<string, string>;
    mapped: Record<string, unknown>;
    isValid: boolean;
    errors: string[];
    duplicateMatches: Array<{
      id: string;
      name: string;
      email: string;
      reasons: string[];
    }>;
  }>;
}

export interface ImportCommitResponse {
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
  invalidCount: number;
  invalidDetails: Array<{ row: number; errors: string[] }>;
  message: string;
}
