import { z } from 'zod';
import { CONTACT_CATEGORIES } from '../models/Contact.js';

export const phoneEntrySchema = z.object({
  label: z.string().trim().max(40).default('Work'),
  value: z.string().trim().min(1, 'Phone number cannot be empty').max(40),
  isPrimary: z.boolean().default(false),
});

export const emailEntrySchema = z.object({
  label: z.string().trim().max(40).default('Work'),
  value: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .max(160),
  isPrimary: z.boolean().default(false),
});

export const addressEntrySchema = z.object({
  label: z.string().trim().max(40).default('Office'),
  street: z.string().trim().max(160).default(''),
  city: z.string().trim().max(80).default(''),
  state: z.string().trim().max(80).default(''),
  postalCode: z.string().trim().max(30).default(''),
  country: z.string().trim().max(80).default(''),
  formatted: z.string().trim().max(300).default(''),
});

export const socialLinkSchema = z.object({
  platform: z.string().trim().min(1, 'Platform is required').max(40),
  url: z
    .string()
    .trim()
    .min(1, 'URL is required')
    .max(300)
    .refine(
      (val) => /^https?:\/\//i.test(val) || /^[a-z0-9.-]+\.[a-z]{2,}/i.test(val),
      'Enter a valid profile URL'
    ),
});

export const customFieldSchema = z.object({
  key: z.string().trim().min(1, 'Field label is required').max(60),
  value: z.string().trim().max(240).default(''),
});

export const contactPayloadSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, 'First name is required')
    .max(80, 'First name must be 80 characters or less'),
  lastName: z
    .string()
    .trim()
    .min(1, 'Last name is required')
    .max(80, 'Last name must be 80 characters or less'),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .max(160)
    .optional(),
  emails: z.array(emailEntrySchema).max(10).optional(),
  phone: z.string().trim().max(40).optional().default(''),
  phones: z.array(phoneEntrySchema).max(10).optional(),
  company: z.string().trim().max(120).optional().default(''),
  jobTitle: z.string().trim().max(120).optional().default(''),
  category: z.enum(CONTACT_CATEGORIES).default('Client'),
  address: z.string().trim().max(300).optional().default(''),
  addresses: z.array(addressEntrySchema).max(10).optional(),
  birthday: z.string().trim().nullable().optional(),
  website: z
    .string()
    .trim()
    .max(300)
    .optional()
    .default('')
    .refine(
      (val) => !val || /^https?:\/\//i.test(val) || /^[a-z0-9.-]+\.[a-z]{2,}/i.test(val),
      'Enter a valid website URL'
    ),
  socialLinks: z.array(socialLinkSchema).max(10).optional().default([]),
  customFields: z.array(customFieldSchema).max(20).optional().default([]),
  groups: z.array(z.string().trim()).max(30).optional().default([]),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).optional().default([]),
  notes: z.string().trim().max(4000).optional().default(''),
  isFavorite: z.boolean().optional().default(false),
});

export const contactUpdateSchema = contactPayloadSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const bulkIdsSchema = z.object({
  ids: z
    .array(z.string().trim().min(1))
    .min(1, 'Select at least one contact')
    .max(200, 'Cannot process more than 200 contacts at once'),
});

export type ContactPayload = z.infer<typeof contactPayloadSchema>;
