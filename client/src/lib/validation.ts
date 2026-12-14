import { z } from 'zod';
import { CONTACT_CATEGORIES } from '@/types/contact';

export const emailEntryFormSchema = z.object({
  label: z.string().trim().max(40).default('Work'),
  value: z
    .string()
    .trim()
    .min(1, 'Email address is required')
    .email('Enter a valid email address')
    .max(160),
  isPrimary: z.boolean().default(false),
});

export const phoneEntryFormSchema = z.object({
  label: z.string().trim().max(40).default('Work'),
  value: z.string().trim().max(40),
  isPrimary: z.boolean().default(false),
});

export const addressEntryFormSchema = z.object({
  label: z.string().trim().max(40).default('Office'),
  street: z.string().trim().max(160).default(''),
  city: z.string().trim().max(80).default(''),
  state: z.string().trim().max(80).default(''),
  postalCode: z.string().trim().max(30).default(''),
  country: z.string().trim().max(80).default(''),
  formatted: z.string().trim().max(300).default(''),
});

export const socialLinkFormSchema = z.object({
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

export const customFieldFormSchema = z.object({
  key: z.string().trim().min(1, 'Field label is required').max(60),
  value: z.string().trim().max(240).default(''),
});

export const contactFormSchema = z.object({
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
  emails: z
    .array(emailEntryFormSchema)
    .min(1, 'At least one email address is required'),
  phones: z.array(phoneEntryFormSchema),
  company: z.string().trim().max(120),
  jobTitle: z.string().trim().max(120),
  category: z.enum(CONTACT_CATEGORIES),
  addresses: z.array(addressEntryFormSchema),
  birthday: z.string().trim(),
  website: z
    .string()
    .trim()
    .max(300)
    .refine(
      (val) => !val || /^https?:\/\//i.test(val) || /^[a-z0-9.-]+\.[a-z]{2,}/i.test(val),
      'Enter a valid website URL'
    ),
  socialLinks: z.array(socialLinkFormSchema),
  customFields: z.array(customFieldFormSchema),
  groups: z.array(z.string()),
  tags: z.array(z.string()),
  notes: z.string().trim().max(4000),
  isFavorite: z.boolean(),
});

export type ContactFormSchema = z.infer<typeof contactFormSchema>;
