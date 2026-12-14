import mongoose from 'mongoose';
import { normalizeEmail, normalizePhone } from './normalize.js';
import type { ContactPayload } from '../validation/contactSchema.js';

export function formatAddressParts(addr: {
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  formatted?: string;
}): string {
  if (addr.formatted && addr.formatted.trim()) {
    return addr.formatted.trim();
  }
  return [addr.street, addr.city, addr.state, addr.postalCode, addr.country]
    .map((s) => (s ?? '').trim())
    .filter(Boolean)
    .join(', ');
}

export function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function buildNormalizedContactData(
  input: Partial<ContactPayload>,
  existing?: {
    email?: string;
    emails?: Array<{ label: string; value: string; isPrimary: boolean }>;
    phone?: string;
    phones?: Array<{ label: string; value: string; isPrimary: boolean }>;
    address?: string;
  }
): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  if (input.firstName !== undefined) out.firstName = input.firstName.trim();
  if (input.lastName !== undefined) out.lastName = input.lastName.trim();
  if (input.company !== undefined) out.company = input.company.trim();
  if (input.jobTitle !== undefined) out.jobTitle = input.jobTitle.trim();
  if (input.category !== undefined) out.category = input.category;
  if (input.notes !== undefined) out.notes = input.notes.trim();
  if (input.isFavorite !== undefined) out.isFavorite = input.isFavorite;
  if (input.website !== undefined) out.website = normalizeUrl(input.website);

  if (input.birthday !== undefined) {
    if (!input.birthday) {
      out.birthday = null;
    } else {
      const d = new Date(input.birthday);
      out.birthday = Number.isNaN(d.getTime()) ? null : d;
    }
  }

  // Normalize emails
  if (input.emails !== undefined) {
    const cleaned = input.emails
      .filter((e) => e.value.trim())
      .map((e, idx) => ({
        label: e.label || 'Work',
        value: e.value.trim().toLowerCase(),
        normalized: normalizeEmail(e.value),
        isPrimary: e.isPrimary || idx === 0,
      }));
    if (cleaned.length > 0 && !cleaned.some((e) => e.isPrimary)) {
      cleaned[0].isPrimary = true;
    }
    const primary = cleaned.find((e) => e.isPrimary) ?? cleaned[0];
    out.emails = cleaned;
    if (primary) {
      out.email = primary.value;
    }
  } else if (input.email !== undefined) {
    const emailVal = normalizeEmail(input.email);
    out.email = emailVal;
    const prevEmails = existing?.emails ?? [];
    if (prevEmails.length <= 1) {
      out.emails = [
        {
          label: prevEmails[0]?.label || 'Work',
          value: emailVal,
          normalized: emailVal,
          isPrimary: true,
        },
      ];
    }
  }

  // Normalize phones
  if (input.phones !== undefined) {
    const cleaned = input.phones
      .filter((p) => p.value.trim())
      .map((p, idx) => ({
        label: p.label || 'Work',
        value: p.value.trim(),
        normalized: normalizePhone(p.value),
        isPrimary: p.isPrimary || idx === 0,
      }));
    if (cleaned.length > 0 && !cleaned.some((p) => p.isPrimary)) {
      cleaned[0].isPrimary = true;
    }
    const primary = cleaned.find((p) => p.isPrimary) ?? cleaned[0];
    out.phones = cleaned;
    out.phone = primary ? primary.value : '';
  } else if (input.phone !== undefined) {
    const phoneVal = input.phone.trim();
    out.phone = phoneVal;
    const prevPhones = existing?.phones ?? [];
    if (!phoneVal) {
      if (prevPhones.length <= 1) out.phones = [];
    } else if (prevPhones.length <= 1) {
      out.phones = [
        {
          label: prevPhones[0]?.label || 'Work',
          value: phoneVal,
          normalized: normalizePhone(phoneVal),
          isPrimary: true,
        },
      ];
    }
  }

  // Normalize addresses
  if (input.addresses !== undefined) {
    const cleaned = input.addresses
      .map((a) => {
        const formatted = formatAddressParts(a);
        return {
          label: a.label || 'Office',
          street: a.street?.trim() || '',
          city: a.city?.trim() || '',
          state: a.state?.trim() || '',
          postalCode: a.postalCode?.trim() || '',
          country: a.country?.trim() || '',
          formatted,
        };
      })
      .filter((a) => Boolean(a.formatted));
    out.addresses = cleaned;
    out.address = cleaned[0]?.formatted ?? '';
  } else if (input.address !== undefined) {
    const addrVal = input.address.trim();
    out.address = addrVal;
    out.addresses = addrVal
      ? [
          {
            label: 'Office',
            street: addrVal,
            city: '',
            state: '',
            postalCode: '',
            country: '',
            formatted: addrVal,
          },
        ]
      : [];
  }

  if (input.socialLinks !== undefined) {
    out.socialLinks = input.socialLinks
      .filter((s) => s.platform.trim() && s.url.trim())
      .map((s) => ({
        platform: s.platform.trim(),
        url: normalizeUrl(s.url),
      }));
  }

  if (input.customFields !== undefined) {
    out.customFields = input.customFields
      .filter((f) => f.key.trim())
      .map((f) => ({
        key: f.key.trim(),
        value: f.value.trim(),
      }));
  }

  if (input.groups !== undefined) {
    out.groups = input.groups
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));
  }

  if (input.tags !== undefined) {
    const seen = new Set<string>();
    const tags: string[] = [];
    for (const raw of input.tags) {
      const cleaned = raw.trim();
      const key = cleaned.toLowerCase();
      if (cleaned && !seen.has(key)) {
        seen.add(key);
        tags.push(cleaned);
      }
    }
    out.tags = tags;
  }

  return out;
}
