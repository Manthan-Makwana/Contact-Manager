import type mongoose from 'mongoose';
import { Contact } from '../models/Contact.js';
import {
  areNamesSimilar,
  normalizeEmail,
  normalizePhone,
} from './normalize.js';

export interface DuplicateCandidateInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  emails?: Array<{ value: string }>;
  phone?: string;
  phones?: Array<{ value: string }>;
  excludeId?: string;
}

export interface DuplicateMatchResult {
  contact: Record<string, unknown>;
  reasons: string[];
  score: number;
}

export async function findPotentialDuplicates(
  ownerId: mongoose.Types.ObjectId | string,
  candidate: DuplicateCandidateInput
): Promise<DuplicateMatchResult[]> {
  const candidateEmails = new Set<string>();
  if (candidate.email) candidateEmails.add(normalizeEmail(candidate.email));
  for (const e of candidate.emails ?? []) {
    if (e.value) candidateEmails.add(normalizeEmail(e.value));
  }

  const candidatePhones = new Set<string>();
  if (candidate.phone) {
    const norm = normalizePhone(candidate.phone);
    if (norm) candidatePhones.add(norm);
  }
  for (const p of candidate.phones ?? []) {
    if (p.value) {
      const norm = normalizePhone(p.value);
      if (norm) candidatePhones.add(norm);
    }
  }

  const query: Record<string, unknown> = {
    ownerId,
    deletedAt: null,
  };
  if (candidate.excludeId) {
    query._id = { $ne: candidate.excludeId };
  }

  const activeContacts = await Contact.find(query)
    .populate('groups', 'name color')
    .lean();

  const matches: DuplicateMatchResult[] = [];

  for (const existing of activeContacts) {
    const reasons: string[] = [];
    let score = 0;

    // Check normalized emails
    const existingEmails = new Set<string>();
    if (existing.email) existingEmails.add(normalizeEmail(existing.email));
    for (const e of existing.emails ?? []) {
      if (e.normalized || e.value) {
        existingEmails.add(e.normalized || normalizeEmail(e.value));
      }
    }
    for (const email of candidateEmails) {
      if (existingEmails.has(email)) {
        reasons.push(`Matching email (${email})`);
        score += 100;
        break;
      }
    }

    // Check normalized phones
    const existingPhones = new Set<string>();
    if (existing.phone) {
      const norm = normalizePhone(existing.phone);
      if (norm) existingPhones.add(norm);
    }
    for (const p of existing.phones ?? []) {
      const norm = p.normalized || normalizePhone(p.value);
      if (norm) existingPhones.add(norm);
    }
    for (const phone of candidatePhones) {
      if (existingPhones.has(phone)) {
        reasons.push('Matching phone number');
        score += 80;
        break;
      }
    }

    // Check similar names
    if (
      candidate.firstName &&
      candidate.lastName &&
      areNamesSimilar(
        candidate.firstName,
        candidate.lastName,
        existing.firstName,
        existing.lastName
      )
    ) {
      reasons.push('Similar name');
      score += 40;
    }

    if (reasons.length > 0) {
      matches.push({
        contact: existing as unknown as Record<string, unknown>,
        reasons,
        score,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 10);
}

export async function findDuplicatePairs(
  ownerId: mongoose.Types.ObjectId | string
) {
  const contacts = await Contact.find({ ownerId, deletedAt: null })
    .populate('groups', 'name color')
    .sort({ createdAt: 1 })
    .lean();

  const pairs: Array<{
    primary: Record<string, unknown>;
    secondary: Record<string, unknown>;
    reasons: string[];
  }> = [];
  const seen = new Set<string>();

  for (let i = 0; i < contacts.length; i++) {
    for (let j = i + 1; j < contacts.length; j++) {
      const a = contacts[i];
      const b = contacts[j];
      const reasons: string[] = [];

      const emailsA = new Set<string>([
        ...(a.email ? [normalizeEmail(a.email)] : []),
        ...(a.emails ?? []).map((e) => e.normalized || normalizeEmail(e.value)),
      ]);
      const emailsB = new Set<string>([
        ...(b.email ? [normalizeEmail(b.email)] : []),
        ...(b.emails ?? []).map((e) => e.normalized || normalizeEmail(e.value)),
      ]);
      for (const em of emailsA) {
        if (emailsB.has(em)) {
          reasons.push(`Matching email (${em})`);
          break;
        }
      }

      const phonesA = new Set<string>(
        [
          ...(a.phone ? [normalizePhone(a.phone)] : []),
          ...(a.phones ?? []).map((p) => p.normalized || normalizePhone(p.value)),
        ].filter(Boolean)
      );
      const phonesB = new Set<string>(
        [
          ...(b.phone ? [normalizePhone(b.phone)] : []),
          ...(b.phones ?? []).map((p) => p.normalized || normalizePhone(p.value)),
        ].filter(Boolean)
      );
      for (const ph of phonesA) {
        if (phonesB.has(ph)) {
          reasons.push('Matching phone number');
          break;
        }
      }

      if (areNamesSimilar(a.firstName, a.lastName, b.firstName, b.lastName)) {
        reasons.push('Similar name');
      }

      if (reasons.length > 0) {
        const key = `${String(a._id)}:${String(b._id)}`;
        if (!seen.has(key)) {
          seen.add(key);
          pairs.push({
            primary: a as unknown as Record<string, unknown>,
            secondary: b as unknown as Record<string, unknown>,
            reasons,
          });
        }
      }
    }
  }

  return pairs;
}
