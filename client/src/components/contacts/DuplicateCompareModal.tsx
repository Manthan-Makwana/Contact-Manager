import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { GitMerge, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/format';
import type { Contact, ContactFormValues } from '@/types/contact';

interface DuplicateCompareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  primary: Contact | null;
  secondary: Contact | null;
  reasons?: string[];
  onConfirmMerge: (
    primaryId: string,
    secondaryId: string,
    mergedData: Partial<ContactFormValues>
  ) => Promise<void>;
}

type FieldChoice = 'primary' | 'secondary';

export function DuplicateCompareModal({
  open,
  onOpenChange,
  primary,
  secondary,
  reasons = [],
  onConfirmMerge,
}: DuplicateCompareModalProps) {
  const [choices, setChoices] = useState<Record<string, FieldChoice>>({
    firstName: 'primary',
    lastName: 'primary',
    company: 'primary',
    jobTitle: 'primary',
    category: 'primary',
    website: 'primary',
    birthday: 'primary',
  });
  const [combineMultiValues, setCombineMultiValues] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  const [merging, setMerging] = useState(false);

  useEffect(() => {
    if (open && primary && secondary) {
      setChoices({
        firstName: primary.firstName ? 'primary' : 'secondary',
        lastName: primary.lastName ? 'primary' : 'secondary',
        company: primary.company ? 'primary' : 'secondary',
        jobTitle: primary.jobTitle ? 'primary' : 'secondary',
        category: 'primary',
        website: primary.website ? 'primary' : 'secondary',
        birthday: primary.birthday ? 'primary' : 'secondary',
      });
      setCombineMultiValues(true);
      setConfirmed(false);
    }
  }, [open, primary, secondary]);

  if (!primary || !secondary) return null;

  const pick = (field: keyof Contact): string => {
    const usePrimary = choices[field] !== 'secondary';
    const val = usePrimary ? primary[field] : secondary[field];
    return typeof val === 'string' ? val : '';
  };

  const handleMerge = async () => {
    setMerging(true);
    try {
      const pEmails =
        primary.emails && primary.emails.length > 0
          ? primary.emails
          : [{ label: 'Work', value: primary.email, isPrimary: true }];
      const sEmails =
        secondary.emails && secondary.emails.length > 0
          ? secondary.emails
          : [{ label: 'Other', value: secondary.email, isPrimary: false }];

      const emailMap = new Map<string, { label: string; value: string; isPrimary: boolean }>();
      for (const e of [...pEmails, ...(combineMultiValues ? sEmails : [])]) {
        const key = e.value.trim().toLowerCase();
        if (key && !emailMap.has(key)) {
          emailMap.set(key, {
            label: e.label || 'Work',
            value: key,
            isPrimary: emailMap.size === 0,
          });
        }
      }

      const pPhones =
        primary.phones && primary.phones.length > 0
          ? primary.phones
          : primary.phone
            ? [{ label: 'Work', value: primary.phone, isPrimary: true }]
            : [];
      const sPhones =
        secondary.phones && secondary.phones.length > 0
          ? secondary.phones
          : secondary.phone
            ? [{ label: 'Mobile', value: secondary.phone, isPrimary: false }]
            : [];

      const phoneMap = new Map<string, { label: string; value: string; isPrimary: boolean }>();
      for (const p of [...pPhones, ...(combineMultiValues ? sPhones : [])]) {
        const key = p.value.replace(/[^\d]/g, '') || p.value;
        if (p.value.trim() && !phoneMap.has(key)) {
          phoneMap.set(key, {
            label: p.label || 'Work',
            value: p.value.trim(),
            isPrimary: phoneMap.size === 0,
          });
        }
      }

      const pAddrs =
        primary.addresses && primary.addresses.length > 0
          ? primary.addresses
          : primary.address
            ? [
                {
                  label: 'Office',
                  street: primary.address,
                  city: '',
                  state: '',
                  postalCode: '',
                  country: '',
                  formatted: primary.address,
                },
              ]
            : [];
      const sAddrs =
        secondary.addresses && secondary.addresses.length > 0
          ? secondary.addresses
          : secondary.address
            ? [
                {
                  label: 'Secondary',
                  street: secondary.address,
                  city: '',
                  state: '',
                  postalCode: '',
                  country: '',
                  formatted: secondary.address,
                },
              ]
            : [];

      const mergedAddresses = combineMultiValues
        ? [...pAddrs, ...sAddrs.filter((sa) => !pAddrs.some((pa) => pa.formatted === sa.formatted))]
        : pAddrs;

      const mergedTags = Array.from(
        new Set([...(primary.tags ?? []), ...(secondary.tags ?? [])])
      );
      const mergedGroupIds = Array.from(
        new Set([
          ...(primary.groups ?? []).map((g) => g._id),
          ...(secondary.groups ?? []).map((g) => g._id),
        ])
      );

      const mergedNotes = [primary.notes, secondary.notes]
        .map((n) => (n ?? '').trim())
        .filter(Boolean)
        .filter((v, idx, arr) => arr.indexOf(v) === idx)
        .join('\n\n---\n\n');

      const mergedBirthday =
        choices.birthday === 'secondary'
          ? secondary.birthday ?? ''
          : primary.birthday ?? '';

      await onConfirmMerge(primary._id, secondary._id, {
        firstName: pick('firstName') || primary.firstName,
        lastName: pick('lastName') || primary.lastName,
        company: pick('company'),
        jobTitle: pick('jobTitle'),
        category:
          choices.category === 'secondary'
            ? secondary.category
            : primary.category,
        website: pick('website'),
        birthday: mergedBirthday
          ? new Date(mergedBirthday).toISOString().slice(0, 10)
          : '',
        emails: Array.from(emailMap.values()),
        phones: Array.from(phoneMap.values()),
        addresses: mergedAddresses,
        tags: mergedTags,
        groups: mergedGroupIds,
        notes: mergedNotes,
        isFavorite: Boolean(primary.isFavorite || secondary.isFavorite),
      });
      onOpenChange(false);
    } finally {
      setMerging(false);
    }
  };

  const fields: Array<{ key: keyof Contact; label: string }> = [
    { key: 'firstName', label: 'First name' },
    { key: 'lastName', label: 'Last name' },
    { key: 'company', label: 'Company' },
    { key: 'jobTitle', label: 'Job title' },
    { key: 'category', label: 'Category' },
    { key: 'website', label: 'Website' },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="cx-overlay fixed inset-0 z-50 bg-[#18181B]/25" />
        <Dialog.Content
          aria-describedby={undefined}
          className="cx-modal fixed left-1/2 top-1/2 z-50 flex max-h-[88vh] w-[calc(100vw-32px)] max-w-[740px] flex-col rounded-[8px] border border-[#E4E4E7] bg-white shadow-[0_16px_40px_rgba(24,24,27,0.14)] focus:outline-none"
        >
          <div className="flex items-center justify-between border-b border-[#E4E4E7] px-6 py-4">
            <div>
              <Dialog.Title className="text-[16px] font-semibold text-[#18181B]">
                Compare & Merge Contacts
              </Dialog.Title>
              {reasons.length > 0 && (
                <p className="mt-0.5 text-[12.5px] text-[#71717A]">
                  Matched on: {reasons.join(' · ')}
                </p>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close compare modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#71717A] hover:bg-[#F5F6F8] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            <div className="grid grid-cols-[130px_1fr_1fr] gap-3 border-b border-[#E4E4E7] pb-2 text-[12px] font-medium text-[#71717A]">
              <div>Field</div>
              <div>Primary Record (Kept)</div>
              <div>Duplicate Record (Merged In)</div>
            </div>

            {fields.map(({ key, label }) => {
              const pVal = String(primary[key] ?? '') || '—';
              const sVal = String(secondary[key] ?? '') || '—';
              const selected = choices[key] ?? 'primary';
              return (
                <div
                  key={key}
                  className="grid grid-cols-1 gap-2 sm:grid-cols-[130px_1fr_1fr] sm:items-center sm:gap-3"
                >
                  <div className="text-[12.5px] font-medium text-[#52525B]">
                    {label}
                  </div>
                  <button
                    type="button"
                    onClick={() => setChoices((prev) => ({ ...prev, [key]: 'primary' }))}
                    className={cn(
                      'rounded-[6px] border px-3 py-2 text-left text-[13px] transition-colors duration-150',
                      selected === 'primary'
                        ? 'border-[#2563EB] bg-[#EFF6FF]/60 font-medium text-[#18181B]'
                        : 'border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F5F6F8]'
                    )}
                  >
                    {pVal}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChoices((prev) => ({ ...prev, [key]: 'secondary' }))}
                    className={cn(
                      'rounded-[6px] border px-3 py-2 text-left text-[13px] transition-colors duration-150',
                      selected === 'secondary'
                        ? 'border-[#2563EB] bg-[#EFF6FF]/60 font-medium text-[#18181B]'
                        : 'border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F5F6F8]'
                    )}
                  >
                    {sVal}
                  </button>
                </div>
              );
            })}

            <div className="rounded-[8px] border border-[#E4E4E7] bg-[#F9FAFB] p-3.5 text-[13px] text-[#3F3F46]">
              <label className="flex cursor-pointer items-center gap-2.5 font-medium text-[#18181B]">
                <input
                  type="checkbox"
                  checked={combineMultiValues}
                  onChange={(e) => setCombineMultiValues(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#2563EB]"
                />
                Preserve unique emails, phone numbers, addresses, tags, groups, and notes from both contacts
              </label>
              <div className="mt-2 grid gap-2 text-[12px] text-[#71717A] sm:grid-cols-2">
                <div>
                  <span className="font-medium text-[#18181B]">Primary emails:</span>{' '}
                  {(primary.emails?.map((e) => e.value) ?? [primary.email]).join(', ')}
                </div>
                <div>
                  <span className="font-medium text-[#18181B]">Duplicate emails:</span>{' '}
                  {(secondary.emails?.map((e) => e.value) ?? [secondary.email]).join(', ')}
                </div>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-[6px] border border-[#E4E4E7] px-3.5 py-2.5 text-[13px] text-[#18181B]">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="h-4 w-4 rounded accent-[#2563EB]"
              />
              <span>
                I confirm merging <strong>{secondary.firstName} {secondary.lastName}</strong> into{' '}
                <strong>{primary.firstName} {primary.lastName}</strong>.
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E4E7] px-6 py-4">
            <Button
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={merging}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleMerge}
              disabled={!confirmed || merging}
            >
              <GitMerge className="h-3.5 w-3.5" strokeWidth={1.75} />
              {merging ? 'Merging...' : 'Confirm Merge'}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
