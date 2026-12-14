import { z } from 'zod';
import { THEME_OPTIONS } from '../models/User.js';

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Name must be 100 characters or less'),
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required')
    .email('Enter a valid email address')
    .max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or less'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Reset token is invalid'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid email address').max(160),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128),
});

export const updatePreferencesSchema = z.object({
  theme: z.enum(THEME_OPTIONS).optional(),
  defaultCountryCode: z.string().trim().min(1).max(10).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  notifications: z
    .object({
      birthdayReminders: z.boolean().optional(),
      followUpReminders: z.boolean().optional(),
      emailDigest: z.boolean().optional(),
    })
    .optional(),
  tableColumns: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  viewMode: z.enum(['list', 'grid']).optional(),
  defaultPageSize: z.number().int().min(5).max(100).optional(),
  showJobTitleInTable: z.boolean().optional(),
  savedFilters: z
    .object({
      sortBy: z.string().trim().max(40).optional(),
      sortOrder: z.string().trim().max(10).optional(),
      category: z.string().trim().max(40).optional(),
    })
    .optional(),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Password is required to delete your account'),
});
