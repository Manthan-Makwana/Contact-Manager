import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Contact } from '@/types/contact';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getInitials(firstName: string, lastName: string): string {
  const first = firstName.trim().charAt(0).toUpperCase();
  const last = lastName.trim().charAt(0).toUpperCase();
  return `${first}${last}` || '?';
}

const AVATAR_TONES = [
  'bg-[#F4F4F5] text-[#3F3F46] border-[#E4E4E7]',
  'bg-[#EFF6FF] text-[#1E40AF] border-[#DBEAFE]',
  'bg-[#F5F5F4] text-[#44403C] border-[#E7E5E4]',
  'bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]',
];

export function getAvatarTone(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % AVATAR_TONES.length;
  return AVATAR_TONES[index];
}

export function formatDateTime(iso: string, timeZone?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  }
}

export function formatShortDate(iso: string, timeZone?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  }
}

export function formatBirthdayDisplay(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function buildWhatsAppHref(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  return `https://wa.me/${digits}`;
}

export function buildGoogleMapsHref(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export function buildVCardString(
  contact: Contact,
  options?: {
    includePhone?: boolean;
    includeEmail?: boolean;
    includeCompany?: boolean;
    includeAddress?: boolean;
    includeWebsite?: boolean;
    includeBirthday?: boolean;
  }
): string {
  const opts = {
    includePhone: true,
    includeEmail: true,
    includeCompany: true,
    includeAddress: true,
    includeWebsite: true,
    includeBirthday: false,
    ...options,
  };

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${contact.lastName};${contact.firstName};;;`,
    `FN:${contact.firstName} ${contact.lastName}`.trim(),
  ];

  if (opts.includeCompany) {
    if (contact.company) lines.push(`ORG:${contact.company}`);
    if (contact.jobTitle) lines.push(`TITLE:${contact.jobTitle}`);
  }

  if (opts.includeEmail) {
    const emails =
      contact.emails && contact.emails.length > 0
        ? contact.emails
        : contact.email
          ? [{ label: 'WORK', value: contact.email }]
          : [];
    for (const e of emails) {
      lines.push(`EMAIL;TYPE=${e.label.toUpperCase()}:${e.value}`);
    }
  }

  if (opts.includePhone) {
    const phones =
      contact.phones && contact.phones.length > 0
        ? contact.phones
        : contact.phone
          ? [{ label: 'WORK', value: contact.phone }]
          : [];
    for (const p of phones) {
      lines.push(`TEL;TYPE=${p.label.toUpperCase()}:${p.value}`);
    }
  }

  if (opts.includeAddress && contact.address) {
    lines.push(`ADR;TYPE=WORK:;;${contact.address};;;;`);
  }

  if (opts.includeWebsite && contact.website) {
    lines.push(`URL:${contact.website}`);
  }

  if (opts.includeBirthday && contact.birthday) {
    lines.push(`BDAY:${new Date(contact.birthday).toISOString().slice(0, 10)}`);
  }

  lines.push('END:VCARD');
  return lines.join('\r\n');
}
