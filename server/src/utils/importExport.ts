import ExcelJS from 'exceljs';
import type { ContactCategory } from '../models/Contact.js';

export const IMPORT_TARGET_FIELDS = [
  'ignore',
  'firstName',
  'lastName',
  'fullName',
  'email',
  'secondaryEmail',
  'phone',
  'secondaryPhone',
  'company',
  'jobTitle',
  'category',
  'address',
  'birthday',
  'website',
  'tags',
  'notes',
] as const;

export type ImportTargetField = (typeof IMPORT_TARGET_FIELDS)[number];

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parseCsvText(rawText: string): {
  headers: string[];
  rows: Record<string, string>[];
} {
  const text = rawText.replace(/^\uFEFF/, '');
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      matrix.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      matrix.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    matrix.push(row);
  }

  const nonEmpty = matrix.filter((r) => r.some((v) => v.trim() !== ''));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = nonEmpty[0].map((h, idx) => h.trim() || `Column ${idx + 1}`);
  const rows = nonEmpty.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      obj[header] = (r[idx] ?? '').trim();
    });
    return obj;
  });

  return { headers, rows };
}

export async function parseExcelBuffer(buffer: Buffer): Promise<{
  headers: string[];
  rows: Record<string, string>[];
}> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return { headers: [], rows: [] };
  }

  const matrix: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (excelRow) => {
    const values: string[] = [];
    excelRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      let val = '';
      if (cell.value instanceof Date) {
        val = cell.value.toISOString().slice(0, 10);
      } else if (
        typeof cell.value === 'object' &&
        cell.value !== null &&
        'text' in cell.value
      ) {
        val = String((cell.value as { text: unknown }).text ?? '');
      } else if (
        typeof cell.value === 'object' &&
        cell.value !== null &&
        'result' in cell.value
      ) {
        val = String((cell.value as { result: unknown }).result ?? '');
      } else {
        val = String(cell.value ?? '');
      }
      values[colNumber - 1] = val.trim();
    });
    matrix.push(values);
  });

  if (matrix.length === 0) return { headers: [], rows: [] };

  const headers = matrix[0].map((h, idx) => (h || '').trim() || `Column ${idx + 1}`);
  const rows = matrix.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = (r[idx] ?? '').trim();
    });
    return obj;
  });

  return { headers, rows };
}

export function parseVCardText(rawText: string): {
  headers: string[];
  rows: Record<string, string>[];
} {
  // Unfold RFC 6350 folded lines
  const unfolded = rawText.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  const rows: Record<string, string>[] = [];
  let current: Record<string, string> | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.toUpperCase() === 'BEGIN:VCARD') {
      current = {
        'First Name': '',
        'Last Name': '',
        Email: '',
        'Secondary Email': '',
        Phone: '',
        'Secondary Phone': '',
        Company: '',
        'Job Title': '',
        Address: '',
        Birthday: '',
        Website: '',
        Tags: '',
        Notes: '',
      };
      continue;
    }

    if (line.toUpperCase() === 'END:VCARD') {
      if (current) {
        rows.push(current);
        current = null;
      }
      continue;
    }

    if (!current) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const keyPart = line.slice(0, colonIdx).toUpperCase();
    const val = line.slice(colonIdx + 1).replace(/\\n/gi, '\n').replace(/\\,/g, ',').trim();
    const baseProp = keyPart.split(';')[0];

    switch (baseProp) {
      case 'N': {
        const parts = val.split(';');
        const last = (parts[0] ?? '').trim();
        const first = (parts[1] ?? '').trim();
        if (first) current['First Name'] = first;
        if (last) current['Last Name'] = last;
        break;
      }
      case 'FN': {
        if (!current['First Name'] && !current['Last Name'] && val) {
          const parts = val.split(/\s+/);
          current['First Name'] = parts[0] ?? '';
          current['Last Name'] = parts.slice(1).join(' ') || parts[0] || '';
        }
        break;
      }
      case 'EMAIL': {
        if (!current.Email) current.Email = val;
        else if (!current['Secondary Email']) current['Secondary Email'] = val;
        break;
      }
      case 'TEL': {
        if (!current.Phone) current.Phone = val;
        else if (!current['Secondary Phone']) current['Secondary Phone'] = val;
        break;
      }
      case 'ORG': {
        current.Company = val.split(';')[0]?.trim() ?? '';
        break;
      }
      case 'TITLE': {
        current['Job Title'] = val;
        break;
      }
      case 'ADR': {
        const formatted = val
          .split(';')
          .map((p) => p.trim())
          .filter(Boolean)
          .join(', ');
        if (formatted && !current.Address) current.Address = formatted;
        break;
      }
      case 'BDAY': {
        current.Birthday = val;
        break;
      }
      case 'URL': {
        if (!current.Website) current.Website = val;
        break;
      }
      case 'CATEGORIES': {
        current.Tags = val;
        break;
      }
      case 'NOTE': {
        current.Notes = val;
        break;
      }
      default:
        break;
    }
  }

  const headers = [
    'First Name',
    'Last Name',
    'Email',
    'Secondary Email',
    'Phone',
    'Secondary Phone',
    'Company',
    'Job Title',
    'Address',
    'Birthday',
    'Website',
    'Tags',
    'Notes',
  ];

  return { headers, rows };
}

export function suggestFieldMapping(
  headers: string[]
): Record<string, ImportTargetField> {
  const mapping: Record<string, ImportTargetField> = {};

  for (const header of headers) {
    const norm = header.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (norm === 'firstname' || norm === 'givenname' || norm === 'first') {
      mapping[header] = 'firstName';
    } else if (norm === 'lastname' || norm === 'surname' || norm === 'familyname' || norm === 'last') {
      mapping[header] = 'lastName';
    } else if (norm === 'name' || norm === 'fullname') {
      mapping[header] = 'fullName';
    } else if (norm === 'email' || norm === 'emailaddress' || norm === 'primaryemail') {
      mapping[header] = 'email';
    } else if (norm === 'secondaryemail' || norm === 'altemail' || norm === 'email2') {
      mapping[header] = 'secondaryEmail';
    } else if (norm === 'phone' || norm === 'phonenumber' || norm === 'mobile' || norm === 'tel') {
      mapping[header] = 'phone';
    } else if (norm === 'secondaryphone' || norm === 'phone2' || norm === 'workphone') {
      mapping[header] = 'secondaryPhone';
    } else if (norm === 'company' || norm === 'organization' || norm === 'org') {
      mapping[header] = 'company';
    } else if (norm === 'jobtitle' || norm === 'title' || norm === 'role' || norm === 'designation') {
      mapping[header] = 'jobTitle';
    } else if (norm === 'category' || norm === 'segment') {
      mapping[header] = 'category';
    } else if (norm === 'address' || norm === 'location') {
      mapping[header] = 'address';
    } else if (norm === 'birthday' || norm === 'dob' || norm === 'dateofbirth') {
      mapping[header] = 'birthday';
    } else if (norm === 'website' || norm === 'url') {
      mapping[header] = 'website';
    } else if (norm === 'tags' || norm === 'tag') {
      mapping[header] = 'tags';
    } else if (norm === 'notes' || norm === 'note') {
      mapping[header] = 'notes';
    } else {
      mapping[header] = 'ignore';
    }
  }

  return mapping;
}

export interface ExportableContact {
  firstName: string;
  lastName: string;
  email: string;
  emails?: Array<{ label: string; value: string; isPrimary?: boolean }>;
  phone?: string;
  phones?: Array<{ label: string; value: string; isPrimary?: boolean }>;
  company?: string;
  jobTitle?: string;
  category?: ContactCategory | string;
  address?: string;
  birthday?: Date | string | null;
  website?: string;
  tags?: string[];
  notes?: string;
  isFavorite?: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export function serializeContactsToCsv(contacts: ExportableContact[]): string {
  const headers = [
    'First Name',
    'Last Name',
    'Email',
    'Phone',
    'Company',
    'Job Title',
    'Category',
    'Favorite',
    'Address',
    'Birthday',
    'Website',
    'Tags',
    'Notes',
    'Created At',
    'Updated At',
  ];

  const rows = contacts.map((c) => [
    c.firstName,
    c.lastName,
    c.email,
    c.phone ?? '',
    c.company ?? '',
    c.jobTitle ?? '',
    c.category ?? 'Client',
    c.isFavorite ? 'Yes' : 'No',
    c.address ?? '',
    c.birthday ? new Date(c.birthday).toISOString().slice(0, 10) : '',
    c.website ?? '',
    (c.tags ?? []).join('; '),
    c.notes ?? '',
    c.createdAt ? new Date(c.createdAt).toISOString() : '',
    c.updatedAt ? new Date(c.updatedAt).toISOString() : '',
  ]);

  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\r\n');
}

export async function serializeContactsToExcel(
  contacts: ExportableContact[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Contacts');

  sheet.columns = [
    { header: 'First Name', key: 'firstName', width: 18 },
    { header: 'Last Name', key: 'lastName', width: 18 },
    { header: 'Email', key: 'email', width: 30 },
    { header: 'Phone', key: 'phone', width: 20 },
    { header: 'Company', key: 'company', width: 24 },
    { header: 'Job Title', key: 'jobTitle', width: 24 },
    { header: 'Category', key: 'category', width: 14 },
    { header: 'Address', key: 'address', width: 34 },
    { header: 'Birthday', key: 'birthday', width: 14 },
    { header: 'Website', key: 'website', width: 26 },
    { header: 'Tags', key: 'tags', width: 22 },
    { header: 'Notes', key: 'notes', width: 36 },
  ];

  sheet.getRow(1).font = { bold: true };

  for (const c of contacts) {
    sheet.addRow({
      firstName: c.firstName,
      lastName: c.lastName,
      email: c.email,
      phone: c.phone ?? '',
      company: c.company ?? '',
      jobTitle: c.jobTitle ?? '',
      category: c.category ?? 'Client',
      address: c.address ?? '',
      birthday: c.birthday ? new Date(c.birthday).toISOString().slice(0, 10) : '',
      website: c.website ?? '',
      tags: (c.tags ?? []).join(', '),
      notes: c.notes ?? '',
    });
  }

  const buf = await workbook.xlsx.writeBuffer();
  return Buffer.from(buf);
}

function escapeVCardValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function serializeContactsToVCard(
  contacts: ExportableContact[]
): string {
  return contacts
    .map((c) => {
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${escapeVCardValue(c.lastName)};${escapeVCardValue(c.firstName)};;;`,
        `FN:${escapeVCardValue(`${c.firstName} ${c.lastName}`.trim())}`,
      ];
      if (c.company) lines.push(`ORG:${escapeVCardValue(c.company)}`);
      if (c.jobTitle) lines.push(`TITLE:${escapeVCardValue(c.jobTitle)}`);

      const emails =
        c.emails && c.emails.length > 0
          ? c.emails
          : c.email
            ? [{ label: 'WORK', value: c.email }]
            : [];
      for (const e of emails) {
        lines.push(`EMAIL;TYPE=${e.label.toUpperCase()}:${e.value}`);
      }

      const phones =
        c.phones && c.phones.length > 0
          ? c.phones
          : c.phone
            ? [{ label: 'WORK', value: c.phone }]
            : [];
      for (const p of phones) {
        lines.push(`TEL;TYPE=${p.label.toUpperCase()}:${p.value}`);
      }

      if (c.address) {
        lines.push(`ADR;TYPE=WORK:;;${escapeVCardValue(c.address)};;;;`);
      }
      if (c.birthday) {
        lines.push(`BDAY:${new Date(c.birthday).toISOString().slice(0, 10)}`);
      }
      if (c.website) {
        lines.push(`URL:${c.website}`);
      }
      if (c.tags && c.tags.length > 0) {
        lines.push(`CATEGORIES:${c.tags.map(escapeVCardValue).join(',')}`);
      }
      if (c.notes) {
        lines.push(`NOTE:${escapeVCardValue(c.notes)}`);
      }
      lines.push('END:VCARD');
      return lines.join('\r\n');
    })
    .join('\r\n');
}
