import { Router, type Response } from 'express';
import multer from 'multer';
import path from 'node:path';
import { z } from 'zod';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { Contact, CONTACT_CATEGORIES, type ContactCategory } from '../models/Contact.js';
import { logContactActivity } from '../utils/activityLogger.js';
import { buildNormalizedContactData } from '../utils/contactNormalizer.js';
import { findPotentialDuplicates } from '../utils/duplicates.js';
import {
  IMPORT_TARGET_FIELDS,
  parseCsvText,
  parseExcelBuffer,
  parseVCardText,
  serializeContactsToCsv,
  serializeContactsToExcel,
  serializeContactsToVCard,
  suggestFieldMapping,
  type ImportTargetField,
} from '../utils/importExport.js';
import { escapeRegex, normalizeEmail, normalizePhone } from '../utils/normalize.js';

const router = Router();
router.use(requireAuth);

const ALLOWED_EXTENSIONS = new Set(['.csv', '.xlsx', '.vcf']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Unsupported file format. Upload .csv, .xlsx, or .vcf files.'));
      return;
    }
    cb(null, true);
  },
});

function parseMappedRow(
  rawRow: Record<string, string>,
  mapping: Record<string, ImportTargetField>
) {
  const fields: Record<string, string> = {};
  for (const [sourceCol, target] of Object.entries(mapping)) {
    if (target === 'ignore') continue;
    const val = (rawRow[sourceCol] ?? '').trim();
    if (val && !fields[target]) {
      fields[target] = val;
    }
  }

  let firstName = fields.firstName ?? '';
  let lastName = fields.lastName ?? '';
  if ((!firstName || !lastName) && fields.fullName) {
    const parts = fields.fullName.trim().split(/\s+/);
    if (!firstName) firstName = parts[0] ?? '';
    if (!lastName) lastName = parts.slice(1).join(' ') || parts[0] || '';
  }

  const email = (fields.email ?? '').trim().toLowerCase();
  const secondaryEmail = (fields.secondaryEmail ?? '').trim().toLowerCase();
  const phone = (fields.phone ?? '').trim();
  const secondaryPhone = (fields.secondaryPhone ?? '').trim();
  const rawCategory = (fields.category ?? '').trim();
  const matchedCat = CONTACT_CATEGORIES.find(
    (c) => c.toLowerCase() === rawCategory.toLowerCase()
  );
  const category: ContactCategory = matchedCat ?? 'Client';

  const emails = [
    ...(email ? [{ label: 'Work', value: email, isPrimary: true }] : []),
    ...(secondaryEmail && secondaryEmail !== email
      ? [{ label: 'Personal', value: secondaryEmail, isPrimary: !email }]
      : []),
  ];

  const phones = [
    ...(phone ? [{ label: 'Work', value: phone, isPrimary: true }] : []),
    ...(secondaryPhone && secondaryPhone !== phone
      ? [{ label: 'Mobile', value: secondaryPhone, isPrimary: !phone }]
      : []),
  ];

  const tags = (fields.tags ?? '')
    .split(/[;,]/)
    .map((t) => t.trim())
    .filter(Boolean);

  return {
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    email,
    emails,
    phone,
    phones,
    company: (fields.company ?? '').trim(),
    jobTitle: (fields.jobTitle ?? '').trim(),
    category,
    address: (fields.address ?? '').trim(),
    birthday: fields.birthday ? fields.birthday.trim() : null,
    website: (fields.website ?? '').trim(),
    tags,
    notes: (fields.notes ?? '').trim(),
  };
}

const importRowValidationSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(80),
  lastName: z.string().min(1, 'Last name is required').max(80),
  email: z.string().email('Valid primary email is required').max(160),
});

router.get('/import/template', async (req: AuthenticatedRequest, res: Response) => {
  const format = String(req.query.format ?? 'csv').toLowerCase();
  const templateRow = [
    {
      firstName: 'Claire',
      lastName: 'Vance',
      email: 'claire.vance@example.com',
      phone: '+1 (415) 602-8410',
      company: 'Northstar Logistics',
      jobTitle: 'VP of Procurement',
      category: 'Client',
      address: '548 Market St, San Francisco, CA 94104',
      birthday: '1988-06-14',
      website: 'https://northstarlogistics.io',
      tags: ['Enterprise', 'Sponsor'],
      notes: 'Primary executive stakeholder.',
    },
  ];

  try {
    if (format === 'xlsx') {
      const buffer = await serializeContactsToExcel(templateRow);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="contactx-import-template.xlsx"'
      );
      res.send(buffer);
      return;
    }

    const csv = serializeContactsToCsv(templateRow);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="contactx-import-template.csv"'
    );
    res.send(csv);
  } catch (err) {
    console.error('Template error:', err);
    res.status(500).json({ message: 'Failed to generate import template.' });
  }
});

router.post(
  '/import/preview',
  (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ message: err.message || 'Invalid upload file.' });
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.file) {
      res.status(400).json({ message: 'Select a .csv, .xlsx, or .vcf file to import.' });
      return;
    }

    try {
      const ext = path.extname(req.file.originalname).toLowerCase();
      let parsed: { headers: string[]; rows: Record<string, string>[] };

      if (ext === '.csv') {
        parsed = parseCsvText(req.file.buffer.toString('utf8'));
      } else if (ext === '.xlsx') {
        parsed = await parseExcelBuffer(req.file.buffer);
      } else if (ext === '.vcf') {
        parsed = parseVCardText(req.file.buffer.toString('utf8'));
      } else {
        res.status(400).json({ message: 'Unsupported file format.' });
        return;
      }

      if (parsed.rows.length === 0) {
        res.status(400).json({ message: 'The uploaded file contains no contact rows.' });
        return;
      }

      if (parsed.rows.length > 500) {
        res.status(400).json({
          message: 'Maximum 500 contacts can be imported in a single batch.',
        });
        return;
      }

      const suggestedMapping = suggestFieldMapping(parsed.headers);

      // Evaluate preview rows (validation + duplicate indicators)
      const ownerId = req.user!._id;
      const previewRows = await Promise.all(
        parsed.rows.slice(0, 100).map(async (rawRow, index) => {
          const mapped = parseMappedRow(rawRow, suggestedMapping);
          const validCheck = importRowValidationSchema.safeParse(mapped);
          const errors = validCheck.success
            ? []
            : validCheck.error.issues.map((i) => i.message);
          const duplicates =
            mapped.email || mapped.phone
              ? await findPotentialDuplicates(ownerId, {
                  firstName: mapped.firstName,
                  lastName: mapped.lastName,
                  email: mapped.email,
                  phone: mapped.phone,
                })
              : [];

          return {
            rowIndex: index + 1,
            raw: rawRow,
            mapped,
            isValid: validCheck.success,
            errors,
            duplicateMatches: duplicates.map((d) => ({
              id: String(d.contact._id),
              name: `${d.contact.firstName} ${d.contact.lastName}`,
              email: String(d.contact.email ?? ''),
              reasons: d.reasons,
            })),
          };
        })
      );

      res.json({
        fileName: req.file.originalname,
        totalRows: parsed.rows.length,
        headers: parsed.headers,
        targetFields: IMPORT_TARGET_FIELDS,
        suggestedMapping,
        rows: parsed.rows,
        preview: previewRows,
      });
    } catch (err) {
      console.error('Import preview error:', err);
      res.status(400).json({
        message: 'Could not parse the uploaded file. Ensure it is formatted properly.',
      });
    }
  }
);

const commitImportSchema = z.object({
  rows: z.array(z.record(z.string())).min(1).max(500),
  mapping: z.record(z.enum(IMPORT_TARGET_FIELDS)),
  duplicateStrategy: z.enum(['skip', 'update', 'create_anyway']).default('skip'),
});

router.post('/import/commit', async (req: AuthenticatedRequest, res: Response) => {
  const parsed = commitImportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid import commit payload.' });
    return;
  }

  const ownerId = req.user!._id;
  const { rows, mapping, duplicateStrategy } = parsed.data;

  let importedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let invalidCount = 0;
  const invalidDetails: Array<{ row: number; errors: string[] }> = [];

  for (let idx = 0; idx < rows.length; idx++) {
    const mapped = parseMappedRow(rows[idx], mapping);
    const check = importRowValidationSchema.safeParse(mapped);
    if (!check.success) {
      invalidCount += 1;
      invalidDetails.push({
        row: idx + 1,
        errors: check.error.issues.map((i) => i.message),
      });
      continue;
    }

    try {
      const normalizedEmail = normalizeEmail(mapped.email);
      const normalizedPhone = normalizePhone(mapped.phone);

      const orFilters: Array<Record<string, unknown>> = [
        { email: normalizedEmail },
        { 'emails.normalized': normalizedEmail },
      ];
      if (normalizedPhone) {
        orFilters.push({ 'phones.normalized': normalizedPhone });
      }

      const existing = await Contact.findOne({
        ownerId,
        deletedAt: null,
        $or: orFilters,
      });

      if (existing) {
        if (duplicateStrategy === 'skip') {
          skippedCount += 1;
          continue;
        }
        if (duplicateStrategy === 'update') {
          const normalized = buildNormalizedContactData(mapped, existing);
          await Contact.updateOne({ _id: existing._id }, { $set: normalized });
          await logContactActivity({
            ownerId,
            contactId: existing._id,
            action: 'updated',
            summary: 'Updated via contact import',
          });
          updatedCount += 1;
          continue;
        }
        // If create_anyway, ensure unique active primary email constraint isn't violated when exact email matches
        if (existing.email === normalizedEmail) {
          skippedCount += 1;
          invalidDetails.push({
            row: idx + 1,
            errors: [`Email ${normalizedEmail} already exists on ${existing.firstName} ${existing.lastName}`],
          });
          continue;
        }
      }

      const normalized = buildNormalizedContactData(mapped);
      const created = await Contact.create({
        ...normalized,
        ownerId,
      });
      await logContactActivity({
        ownerId,
        contactId: created._id,
        action: 'created',
        summary: 'Imported contact',
      });
      importedCount += 1;
    } catch (err) {
      console.error(`Import row ${idx + 1} error:`, err);
      invalidCount += 1;
      invalidDetails.push({
        row: idx + 1,
        errors: ['Failed to save contact due to conflicting or invalid data.'],
      });
    }
  }

  res.json({
    importedCount,
    updatedCount,
    skippedCount,
    invalidCount,
    invalidDetails: invalidDetails.slice(0, 25),
    message: `Import complete: ${importedCount} added, ${updatedCount} updated, ${skippedCount} skipped, ${invalidCount} invalid.`,
  });
});

router.get('/export', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ownerId = req.user!._id;
    const format = String(req.query.format ?? 'csv').toLowerCase();
    const filter: Record<string, unknown> = { ownerId, deletedAt: null };

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        { phone: regex },
        { company: regex },
        { jobTitle: regex },
        { address: regex },
        { tags: regex },
        { notes: regex },
      ];
    }

    const category =
      typeof req.query.category === 'string' ? req.query.category.trim() : '';
    if (category && category !== 'All') filter.category = category;
    if (req.query.favorite === 'true') filter.isFavorite = true;
    if (req.query.recent === 'true') {
      filter.createdAt = { $gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) };
    }

    const idsParam = typeof req.query.ids === 'string' ? req.query.ids.trim() : '';
    if (idsParam) {
      const ids = idsParam.split(',').map((s) => s.trim()).filter(Boolean);
      if (ids.length > 0) filter._id = { $in: ids };
    }

    const contacts = await Contact.find(filter)
      .sort({ firstName: 1, lastName: 1 })
      .lean();

    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === 'xlsx') {
      const buf = await serializeContactsToExcel(contacts);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="contactx-export-${dateStamp}.xlsx"`
      );
      res.send(buf);
      return;
    }

    if (format === 'vcf') {
      const vcf = serializeContactsToVCard(contacts);
      res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="contactx-export-${dateStamp}.vcf"`
      );
      res.send(vcf);
      return;
    }

    const csv = serializeContactsToCsv(contacts);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="contactx-export-${dateStamp}.csv"`
    );
    res.send(csv);
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ message: 'Failed to export contacts.' });
  }
});

export default router;
