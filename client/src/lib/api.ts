import axios from 'axios';
import type {
  AnalyticsOverview,
  Contact,
  ContactActivity,
  ContactFormValues,
  ContactGroup,
  ContactsListResponse,
  DuplicateMatch,
  DuplicatePair,
  ImportCommitResponse,
  ImportPreviewResponse,
  Reminder,
  SortField,
  SortOrder,
  User,
  UserPreferences,
} from '@/types/contact';

export const apiClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 20000,
});

export interface ListContactsParams {
  search?: string;
  category?: string;
  favorite?: boolean;
  recent?: boolean;
  recentlyViewed?: boolean;
  groupId?: string;
  tag?: string;
  hasBirthday?: boolean;
  createdFrom?: string;
  createdTo?: string;
  trashed?: boolean;
  sortBy?: SortField;
  sortOrder?: SortOrder;
  page?: number;
  limit?: number;
}

export function getApiErrorMessage(
  err: unknown,
  fallback = 'An unexpected error occurred.'
): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
    if (err.code === 'ERR_NETWORK') {
      return 'Unable to connect to the ContactX API server.';
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function getApiFieldErrors(err: unknown): Record<string, string> {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { errors?: Record<string, string> } | undefined;
    if (data?.errors && typeof data.errors === 'object') {
      return data.errors;
    }
  }
  return {};
}

// Auth & Account
export async function fetchCurrentUser(): Promise<User> {
  const res = await apiClient.get<{ user: User }>('/auth/me');
  return res.data.user;
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<User> {
  const res = await apiClient.post<{ user: User }>('/auth/login', payload);
  return res.data.user;
}

export async function registerUser(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<User> {
  const res = await apiClient.post<{ user: User }>('/auth/register', payload);
  return res.data.user;
}

export async function logoutUser(): Promise<void> {
  await apiClient.post('/auth/logout');
}

export async function requestPasswordReset(email: string): Promise<{
  message: string;
  resetToken?: string;
}> {
  const res = await apiClient.post<{ message: string; resetToken?: string }>(
    '/auth/forgot-password',
    { email }
  );
  return res.data;
}

export async function resetPassword(payload: {
  token: string;
  password: string;
}): Promise<User> {
  const res = await apiClient.post<{ user: User }>('/auth/reset-password', payload);
  return res.data.user;
}

export async function updateProfile(payload: {
  name: string;
  email: string;
}): Promise<User> {
  const res = await apiClient.patch<{ user: User }>('/auth/profile', payload);
  return res.data.user;
}

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ message: string }> {
  const res = await apiClient.patch<{ message: string }>('/auth/password', payload);
  return res.data;
}

export async function updateUserPreferences(
  payload: Partial<UserPreferences>
): Promise<User> {
  const res = await apiClient.patch<{ user: User }>('/auth/preferences', payload);
  return res.data.user;
}

export async function deleteUserAccount(password: string): Promise<void> {
  await apiClient.delete('/auth/account', { data: { password } });
}

// Contacts
export async function fetchContacts(
  params: ListContactsParams
): Promise<ContactsListResponse> {
  const query: Record<string, string | number | boolean> = {};
  if (params.search) query.search = params.search;
  if (params.category && params.category !== 'All') query.category = params.category;
  if (params.favorite) query.favorite = true;
  if (params.recent) query.recent = true;
  if (params.recentlyViewed) query.recentlyViewed = true;
  if (params.groupId) query.groupId = params.groupId;
  if (params.tag) query.tag = params.tag;
  if (params.hasBirthday) query.hasBirthday = true;
  if (params.createdFrom) query.createdFrom = params.createdFrom;
  if (params.createdTo) query.createdTo = params.createdTo;
  if (params.trashed) query.trashed = true;
  if (params.sortBy) query.sortBy = params.sortBy;
  if (params.sortOrder) query.sortOrder = params.sortOrder;
  if (params.page) query.page = params.page;
  if (params.limit) query.limit = params.limit;

  const response = await apiClient.get<ContactsListResponse>('/contacts', {
    params: query,
  });
  return response.data;
}

export async function fetchContactDetail(
  id: string,
  trackView = true
): Promise<{ data: Contact; activities: ContactActivity[] }> {
  const response = await apiClient.get<{
    data: Contact;
    activities: ContactActivity[];
  }>(`/contacts/${id}`, {
    params: trackView ? { trackView: true } : undefined,
  });
  return response.data;
}

export async function createContact(
  payload: ContactFormValues | Record<string, unknown>
): Promise<Contact> {
  const cleaned = cleanContactPayload(payload);
  const response = await apiClient.post<{ data: Contact }>('/contacts', cleaned);
  return response.data.data;
}

export async function updateContact(
  id: string,
  payload: Partial<ContactFormValues> | Record<string, unknown>
): Promise<Contact> {
  const cleaned = cleanContactPayload(payload);
  const response = await apiClient.patch<{ data: Contact }>(
    `/contacts/${id}`,
    cleaned
  );
  return response.data.data;
}

function cleanContactPayload(
  payload: Partial<ContactFormValues> | Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...payload };
  if (Array.isArray(out.phones)) {
    out.phones = (out.phones as Array<{ value?: string }>).filter((p) =>
      Boolean(p.value?.trim())
    );
  }
  if (Array.isArray(out.emails)) {
    out.emails = (out.emails as Array<{ value?: string }>).filter((e) =>
      Boolean(e.value?.trim())
    );
  }
  if (Array.isArray(out.addresses)) {
    out.addresses = (out.addresses as Array<{ formatted?: string; street?: string }>).filter(
      (a) => Boolean((a.formatted || a.street || '').trim())
    );
  }
  return out;
}

export async function uploadContactAvatar(
  id: string,
  file: File
): Promise<Contact> {
  const formData = new FormData();
  formData.append('avatar', file);
  const res = await apiClient.post<{ data: Contact }>(
    `/contacts/${id}/avatar`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return res.data.data;
}

export async function removeContactAvatar(id: string): Promise<Contact> {
  const res = await apiClient.delete<{ data: Contact }>(`/contacts/${id}/avatar`);
  return res.data.data;
}

export async function deleteContact(
  id: string,
  permanent = false
): Promise<void> {
  await apiClient.delete(`/contacts/${id}`, {
    params: permanent ? { permanent: true } : undefined,
  });
}

export async function restoreContact(id: string): Promise<Contact> {
  const res = await apiClient.post<{ data: Contact }>(`/contacts/${id}/restore`);
  return res.data.data;
}

export async function bulkDeleteContacts(
  ids: string[],
  permanent = false
): Promise<{ deletedCount: number; message: string }> {
  const response = await apiClient.post<{ deletedCount: number; message: string }>(
    '/contacts/bulk-delete',
    { ids, permanent }
  );
  return response.data;
}

export async function bulkRestoreContacts(
  ids: string[]
): Promise<{ restoredCount: number; message: string }> {
  const response = await apiClient.post<{ restoredCount: number; message: string }>(
    '/contacts/bulk-restore',
    { ids }
  );
  return response.data;
}

export async function emptyTrash(): Promise<{ deletedCount: number; message: string }> {
  const res = await apiClient.post<{ deletedCount: number; message: string }>(
    '/contacts/trash/empty'
  );
  return res.data;
}

export async function seedContacts(
  force = false
): Promise<{ insertedCount: number; message: string }> {
  const response = await apiClient.post<{ insertedCount: number; message: string }>(
    '/contacts/seed',
    { force }
  );
  return response.data;
}

// Duplicates & Merge
export async function checkDuplicates(payload: {
  firstName?: string;
  lastName?: string;
  emails?: Array<{ value: string }>;
  phones?: Array<{ value: string }>;
  excludeId?: string;
}): Promise<DuplicateMatch[]> {
  const res = await apiClient.post<{ data: DuplicateMatch[] }>(
    '/contacts/duplicates/check',
    payload
  );
  return res.data.data;
}

export async function fetchDuplicatePairs(): Promise<DuplicatePair[]> {
  const res = await apiClient.get<{ data: DuplicatePair[] }>('/contacts/duplicates');
  return res.data.data;
}

export async function mergeContacts(payload: {
  primaryId: string;
  secondaryId: string;
  mergedData: Partial<ContactFormValues>;
}): Promise<Contact> {
  const res = await apiClient.post<{ data: Contact }>('/contacts/merge', {
    ...payload,
    mergedData: cleanContactPayload(payload.mergedData),
  });
  return res.data.data;
}

// Import & Export
export async function previewImportFile(file: File): Promise<ImportPreviewResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiClient.post<ImportPreviewResponse>(
    '/contacts/import/preview',
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return res.data;
}

export async function commitImport(payload: {
  rows: Record<string, string>[];
  mapping: Record<string, string>;
  duplicateStrategy: 'skip' | 'update' | 'create_anyway';
}): Promise<ImportCommitResponse> {
  const res = await apiClient.post<ImportCommitResponse>(
    '/contacts/import/commit',
    payload
  );
  return res.data;
}

export async function exportContactsFile(
  params: ListContactsParams & { ids?: string[]; format?: 'csv' | 'xlsx' | 'vcf' }
): Promise<Blob> {
  const query: Record<string, string | boolean> = {};
  if (params.format) query.format = params.format;
  if (params.search) query.search = params.search;
  if (params.category && params.category !== 'All') query.category = params.category;
  if (params.favorite) query.favorite = true;
  if (params.recent) query.recent = true;
  if (params.ids && params.ids.length > 0) query.ids = params.ids.join(',');

  const response = await apiClient.get<Blob>('/contacts/export', {
    params: query,
    responseType: 'blob',
  });
  return response.data;
}

export async function downloadImportTemplate(format: 'csv' | 'xlsx'): Promise<Blob> {
  const res = await apiClient.get<Blob>('/contacts/import/template', {
    params: { format },
    responseType: 'blob',
  });
  return res.data;
}

export async function downloadContactVCard(id: string): Promise<Blob> {
  const res = await apiClient.get<Blob>(`/contacts/${id}/vcard`, {
    responseType: 'blob',
  });
  return res.data;
}

// Groups & Tags
export async function fetchGroups(): Promise<ContactGroup[]> {
  const res = await apiClient.get<{ data: ContactGroup[] }>('/groups');
  return res.data.data;
}

export async function fetchTags(): Promise<Array<{ name: string; count: number }>> {
  const res = await apiClient.get<{ data: Array<{ name: string; count: number }> }>(
    '/groups/tags'
  );
  return res.data.data;
}

export async function createGroup(payload: {
  name: string;
  description?: string;
}): Promise<ContactGroup> {
  const res = await apiClient.post<{ data: ContactGroup }>('/groups', payload);
  return res.data.data;
}

export async function updateGroup(
  id: string,
  payload: { name?: string; description?: string }
): Promise<ContactGroup> {
  const res = await apiClient.patch<{ data: ContactGroup }>(`/groups/${id}`, payload);
  return res.data.data;
}

export async function deleteGroup(id: string): Promise<void> {
  await apiClient.delete(`/groups/${id}`);
}

export async function bulkAssignGroup(payload: {
  contactIds: string[];
  groupId: string;
  action: 'add' | 'remove';
}): Promise<{ message: string; modifiedCount: number }> {
  const res = await apiClient.post<{ message: string; modifiedCount: number }>(
    '/groups/bulk-assign',
    payload
  );
  return res.data;
}

// Reminders
export async function fetchReminders(
  status: 'all' | 'upcoming' | 'overdue' | 'completed' | 'pending' = 'all'
): Promise<{
  data: Reminder[];
  counts: { overdue: number; upcoming: number; completed: number; pending: number };
}> {
  const res = await apiClient.get<{
    data: Reminder[];
    counts: { overdue: number; upcoming: number; completed: number; pending: number };
  }>('/reminders', { params: { status } });
  return res.data;
}

export async function createReminder(payload: {
  contactId?: string | null;
  title: string;
  type: 'birthday' | 'follow_up' | 'custom';
  dueAt: string;
  notes?: string;
  recurringAnnual?: boolean;
}): Promise<Reminder> {
  const res = await apiClient.post<{ data: Reminder }>('/reminders', payload);
  return res.data.data;
}

export async function updateReminder(
  id: string,
  payload: Partial<{
    title: string;
    type: 'birthday' | 'follow_up' | 'custom';
    dueAt: string;
    notes: string;
    recurringAnnual: boolean;
    completed: boolean;
  }>
): Promise<Reminder> {
  const res = await apiClient.patch<{ data: Reminder }>(`/reminders/${id}`, payload);
  return res.data.data;
}

export async function deleteReminder(id: string): Promise<void> {
  await apiClient.delete(`/reminders/${id}`);
}

// Analytics
export async function fetchAnalyticsOverview(): Promise<AnalyticsOverview> {
  const res = await apiClient.get<AnalyticsOverview>('/analytics/overview');
  return res.data;
}
