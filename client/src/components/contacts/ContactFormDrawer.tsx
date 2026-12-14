import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import {
  checkDuplicates,
  getApiErrorMessage,
  getApiFieldErrors,
} from '@/lib/api';
import { cn } from '@/lib/format';
import { contactFormSchema } from '@/lib/validation';
import {
  CONTACT_CATEGORIES,
  type Contact,
  type ContactFormValues,
  type ContactGroup,
  type DuplicateMatch,
} from '@/types/contact';

interface ContactFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingContact: Contact | null;
  availableGroups: ContactGroup[];
  defaultCountryCode?: string;
  onSubmitContact: (
    values: ContactFormValues,
    contactId?: string
  ) => Promise<void>;
  onOpenDuplicateMerge?: (existing: Contact) => void;
}

const CATEGORY_OPTIONS = CONTACT_CATEGORIES.map((category) => ({
  value: category,
  label: category,
}));

const SOCIAL_PLATFORMS = ['LinkedIn', 'X / Twitter', 'GitHub', 'Instagram', 'Other'];

const EMPTY_DEFAULTS: ContactFormValues = {
  firstName: '',
  lastName: '',
  emails: [{ label: 'Work', value: '', isPrimary: true }],
  phones: [{ label: 'Work', value: '', isPrimary: true }],
  company: '',
  jobTitle: '',
  category: 'Client',
  addresses: [
    {
      label: 'Office',
      street: '',
      city: '',
      state: '',
      postalCode: '',
      country: '',
      formatted: '',
    },
  ],
  birthday: '',
  website: '',
  socialLinks: [],
  customFields: [],
  groups: [],
  tags: [],
  notes: '',
  isFavorite: false,
};

const INPUT_CLASS =
  'h-9 w-full rounded-[6px] border border-[#E4E4E7] bg-white px-3 text-[13.5px] text-[#18181B] placeholder:text-[#A1A1AA] transition-colors duration-150 hover:border-[#D4D4D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 focus-visible:border-[#2563EB]';

export function ContactFormDrawer({
  open,
  onOpenChange,
  editingContact,
  availableGroups,
  defaultCountryCode = '+1',
  onSubmitContact,
  onOpenDuplicateMerge,
}: ContactFormDrawerProps) {
  const isEditing = Boolean(editingContact);
  const [tagDraft, setTagDraft] = useState('');
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([]);
  const [bypassDuplicateWarning, setBypassDuplicateWarning] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: EMPTY_DEFAULTS,
  });

  const emailsArray = useFieldArray({ control, name: 'emails' });
  const phonesArray = useFieldArray({ control, name: 'phones' });
  const addressesArray = useFieldArray({ control, name: 'addresses' });
  const socialArray = useFieldArray({ control, name: 'socialLinks' });
  const customArray = useFieldArray({ control, name: 'customFields' });

  const currentTags = watch('tags');
  const currentGroups = watch('groups');

  useEffect(() => {
    if (open) {
      setDuplicates([]);
      setBypassDuplicateWarning(false);
      setTagDraft('');
      if (editingContact) {
        const emails =
          editingContact.emails && editingContact.emails.length > 0
            ? editingContact.emails
            : [{ label: 'Work', value: editingContact.email, isPrimary: true }];
        const phones =
          editingContact.phones && editingContact.phones.length > 0
            ? editingContact.phones
            : editingContact.phone
              ? [{ label: 'Work', value: editingContact.phone, isPrimary: true }]
              : [{ label: 'Work', value: '', isPrimary: true }];
        const addresses =
          editingContact.addresses && editingContact.addresses.length > 0
            ? editingContact.addresses
            : editingContact.address
              ? [
                  {
                    label: 'Office',
                    street: editingContact.address,
                    city: '',
                    state: '',
                    postalCode: '',
                    country: '',
                    formatted: editingContact.address,
                  },
                ]
              : [
                  {
                    label: 'Office',
                    street: '',
                    city: '',
                    state: '',
                    postalCode: '',
                    country: '',
                    formatted: '',
                  },
                ];

        reset({
          firstName: editingContact.firstName,
          lastName: editingContact.lastName,
          emails,
          phones,
          company: editingContact.company ?? '',
          jobTitle: editingContact.jobTitle ?? '',
          category: editingContact.category ?? 'Client',
          addresses,
          birthday: editingContact.birthday
            ? new Date(editingContact.birthday).toISOString().slice(0, 10)
            : '',
          website: editingContact.website ?? '',
          socialLinks: editingContact.socialLinks ?? [],
          customFields: editingContact.customFields ?? [],
          groups: (editingContact.groups ?? []).map((g) => g._id),
          tags: editingContact.tags ?? [],
          notes: editingContact.notes ?? '',
          isFavorite: Boolean(editingContact.isFavorite),
        });
      } else {
        reset(EMPTY_DEFAULTS);
      }
    }
  }, [open, editingContact, reset]);

  const addTag = (raw: string) => {
    const cleaned = raw.trim().replace(/,$/, '');
    if (!cleaned) return;
    if (!currentTags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setValue('tags', [...currentTags, cleaned]);
    }
    setTagDraft('');
  };

  const toggleGroup = (groupId: string) => {
    if (currentGroups.includes(groupId)) {
      setValue(
        'groups',
        currentGroups.filter((id) => id !== groupId)
      );
    } else {
      setValue('groups', [...currentGroups, groupId]);
    }
  };

  const onFormSubmit = async (values: ContactFormValues) => {
    // Run duplicate detection before saving if not already confirmed
    if (!bypassDuplicateWarning) {
      try {
        const matches = await checkDuplicates({
          firstName: values.firstName,
          lastName: values.lastName,
          emails: values.emails,
          phones: values.phones,
          excludeId: editingContact?._id,
        });
        if (matches.length > 0) {
          setDuplicates(matches);
          return;
        }
      } catch {
        // Proceed if duplicate check fails transiently
      }
    }

    try {
      await onSubmitContact(values, editingContact?._id);
      onOpenChange(false);
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err);
      let mapped = false;
      if (fieldErrors.firstName) {
        setError('firstName', { type: 'server', message: fieldErrors.firstName });
        mapped = true;
      }
      if (fieldErrors.lastName) {
        setError('lastName', { type: 'server', message: fieldErrors.lastName });
        mapped = true;
      }
      if (fieldErrors.email) {
        setError('emails.0.value', { type: 'server', message: fieldErrors.email });
        mapped = true;
      }
      if (!mapped) {
        setError('root', {
          type: 'server',
          message: getApiErrorMessage(err, 'Unable to save contact.'),
        });
      }
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="cx-overlay fixed inset-0 z-40 bg-[#18181B]/20" />
        <Dialog.Content
          aria-describedby={undefined}
          className="cx-drawer-right fixed inset-0 z-50 flex flex-col bg-white shadow-[-8px_0_32px_rgba(24,24,27,0.08)] focus:outline-none sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[480px] sm:border-l sm:border-[#E4E4E7]"
        >
          <div className="flex items-center justify-between border-b border-[#E4E4E7] px-6 py-4">
            <Dialog.Title className="text-[18px] font-semibold text-[#18181B] tracking-[-0.01em]">
              {isEditing ? 'Edit Contact' : 'Add Contact'}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close form"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#71717A] transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/35"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </Dialog.Close>
          </div>

          <form
            onSubmit={handleSubmit(onFormSubmit)}
            noValidate
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
              {errors.root?.message && (
                <div
                  role="alert"
                  className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] text-[#DC2626]"
                >
                  {errors.root.message}
                </div>
              )}

              {duplicates.length > 0 && (
                <div
                  role="status"
                  className="rounded-[8px] border border-[#FCD34D] bg-[#FFFBEB] p-3.5 text-[13px] text-[#18181B]"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                      strokeWidth={1.75}
                    />
                    <div className="flex-1 space-y-2">
                      <div className="font-medium">
                        Possible duplicate contact{duplicates.length > 1 ? 's' : ''} detected
                      </div>
                      <ul className="space-y-1.5 text-[12.5px] text-[#52525B]">
                        {duplicates.slice(0, 3).map((d) => (
                          <li
                            key={d.contact._id}
                            className="flex items-center justify-between gap-2 rounded-[6px] border border-[#FDE68A] bg-white px-2.5 py-1.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium text-[#18181B]">
                                {d.contact.firstName} {d.contact.lastName}
                              </div>
                              <div className="truncate text-[11.5px] text-[#71717A]">
                                {d.reasons.join(' · ')}
                              </div>
                            </div>
                            {onOpenDuplicateMerge && (
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenChange(false);
                                  onOpenDuplicateMerge(d.contact);
                                }}
                                className="shrink-0 text-[12px] font-medium text-[#2563EB] hover:underline"
                              >
                                Compare
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                      <div className="flex items-center gap-2 pt-1">
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          onClick={() => setBypassDuplicateWarning(true)}
                        >
                          Save Anyway
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setDuplicates([])}
                        >
                          Dismiss
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Identity */}
              <div className="space-y-4">
                <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                  Identity
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-firstName"
                      className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
                    >
                      First name <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="contact-firstName"
                      type="text"
                      placeholder="Claire"
                      aria-invalid={Boolean(errors.firstName)}
                      className={cn(
                        INPUT_CLASS,
                        errors.firstName && 'border-[#DC2626]'
                      )}
                      {...register('firstName')}
                    />
                    {errors.firstName && (
                      <p className="mt-1 text-[12px] text-[#DC2626]">
                        {errors.firstName.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-lastName"
                      className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
                    >
                      Last name <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="contact-lastName"
                      type="text"
                      placeholder="Vance"
                      aria-invalid={Boolean(errors.lastName)}
                      className={cn(
                        INPUT_CLASS,
                        errors.lastName && 'border-[#DC2626]'
                      )}
                      {...register('lastName')}
                    />
                    {errors.lastName && (
                      <p className="mt-1 text-[12px] text-[#DC2626]">
                        {errors.lastName.message}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Emails */}
              <div className="space-y-3 border-t border-[#E4E4E7] pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Email Addresses
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      emailsArray.append({
                        label: 'Personal',
                        value: '',
                        isPrimary: false,
                      })
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2563EB] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add email
                  </button>
                </div>

                {emailsArray.fields.map((field, idx) => (
                  <div key={field.id} className="space-y-1">
                    {idx === 0 && (
                      <label
                        htmlFor="contact-email"
                        className="mb-1 block text-[12px] font-medium text-[#3F3F46]"
                      >
                        Email address <span className="text-[#DC2626]">*</span>
                      </label>
                    )}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Label"
                        aria-label={`Email ${idx + 1} label`}
                        className="h-9 w-24 shrink-0 rounded-[6px] border border-[#E4E4E7] bg-white px-2.5 text-[12.5px] text-[#52525B]"
                        {...register(`emails.${idx}.label`)}
                      />
                      <input
                        id={idx === 0 ? 'contact-email' : undefined}
                        type="email"
                        placeholder="claire.vance@company.com"
                        aria-invalid={Boolean(errors.emails?.[idx]?.value)}
                        className={cn(
                          INPUT_CLASS,
                          errors.emails?.[idx]?.value && 'border-[#DC2626]'
                        )}
                        {...register(`emails.${idx}.value`)}
                      />
                      {emailsArray.fields.length > 1 && (
                        <button
                          type="button"
                          onClick={() => emailsArray.remove(idx)}
                          aria-label="Remove email"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-[#A1A1AA] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    {errors.emails?.[idx]?.value && (
                      <p className="text-[12px] text-[#DC2626]">
                        {errors.emails[idx]?.value?.message}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Phones */}
              <div className="space-y-3 border-t border-[#E4E4E7] pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Phone Numbers
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      phonesArray.append({
                        label: 'Mobile',
                        value: '',
                        isPrimary: false,
                      })
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2563EB] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add phone
                  </button>
                </div>

                {phonesArray.fields.map((field, idx) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Label"
                      aria-label={`Phone ${idx + 1} label`}
                      className="h-9 w-24 shrink-0 rounded-[6px] border border-[#E4E4E7] bg-white px-2.5 text-[12.5px] text-[#52525B]"
                      {...register(`phones.${idx}.label`)}
                    />
                    <input
                      type="tel"
                      placeholder={`${defaultCountryCode} (415) 602-8410`}
                      aria-label={`Phone number ${idx + 1}`}
                      className={INPUT_CLASS}
                      {...register(`phones.${idx}.value`)}
                    />
                    {phonesArray.fields.length > 1 && (
                      <button
                        type="button"
                        onClick={() => phonesArray.remove(idx)}
                        aria-label="Remove phone"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-[#A1A1AA] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Organization */}
              <div className="space-y-4 border-t border-[#E4E4E7] pt-5">
                <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                  Organization & Profile
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-company"
                      className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
                    >
                      Company
                    </label>
                    <input
                      id="contact-company"
                      type="text"
                      placeholder="Northstar Logistics"
                      className={INPUT_CLASS}
                      {...register('company')}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-jobTitle"
                      className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
                    >
                      Job designation
                    </label>
                    <input
                      id="contact-jobTitle"
                      type="text"
                      placeholder="VP of Procurement"
                      className={INPUT_CLASS}
                      {...register('jobTitle')}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="contact-category"
                      className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
                    >
                      Category
                    </label>
                    <Controller
                      name="category"
                      control={control}
                      render={({ field }) => (
                        <Select
                          id="contact-category"
                          value={field.value}
                          onValueChange={field.onChange}
                          options={CATEGORY_OPTIONS}
                          className="w-full"
                        />
                      )}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="contact-birthday"
                      className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
                    >
                      Date of birth
                    </label>
                    <input
                      id="contact-birthday"
                      type="date"
                      className={INPUT_CLASS}
                      {...register('birthday')}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-website"
                    className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
                  >
                    Website
                  </label>
                  <input
                    id="contact-website"
                    type="url"
                    placeholder="https://company.com"
                    className={INPUT_CLASS}
                    {...register('website')}
                  />
                  {errors.website && (
                    <p className="mt-1 text-[12px] text-[#DC2626]">
                      {errors.website.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Addresses */}
              <div className="space-y-3 border-t border-[#E4E4E7] pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Addresses
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      addressesArray.append({
                        label: 'Home',
                        street: '',
                        city: '',
                        state: '',
                        postalCode: '',
                        country: '',
                        formatted: '',
                      })
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2563EB] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add address
                  </button>
                </div>

                {addressesArray.fields.map((field, idx) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Label"
                      className="h-9 w-24 shrink-0 rounded-[6px] border border-[#E4E4E7] bg-white px-2.5 text-[12.5px] text-[#52525B]"
                      {...register(`addresses.${idx}.label`)}
                    />
                    <input
                      type="text"
                      placeholder="548 Market St, San Francisco, CA 94104"
                      className={INPUT_CLASS}
                      {...register(`addresses.${idx}.formatted`)}
                    />
                    {addressesArray.fields.length > 1 && (
                      <button
                        type="button"
                        onClick={() => addressesArray.remove(idx)}
                        aria-label="Remove address"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-[#A1A1AA] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Social Links & Custom Fields */}
              <div className="space-y-4 border-t border-[#E4E4E7] pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Social Links
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      socialArray.append({ platform: 'LinkedIn', url: '' })
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2563EB] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add social link
                  </button>
                </div>

                {socialArray.fields.map((field, idx) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <select
                      className="h-9 w-28 shrink-0 rounded-[6px] border border-[#E4E4E7] bg-white px-2 text-[12.5px] text-[#18181B]"
                      {...register(`socialLinks.${idx}.platform`)}
                    >
                      {SOCIAL_PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <input
                      type="url"
                      placeholder="https://linkedin.com/in/..."
                      className={INPUT_CLASS}
                      {...register(`socialLinks.${idx}.url`)}
                    />
                    <button
                      type="button"
                      onClick={() => socialArray.remove(idx)}
                      aria-label="Remove social link"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-[#A1A1AA] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                <div className="flex items-center justify-between pt-2">
                  <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Custom Fields
                  </h3>
                  <button
                    type="button"
                    onClick={() => customArray.append({ key: '', value: '' })}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2563EB] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add custom field
                  </button>
                </div>

                {customArray.fields.map((field, idx) => (
                  <div key={field.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Field name (e.g. Timezone)"
                      className={INPUT_CLASS}
                      {...register(`customFields.${idx}.key`)}
                    />
                    <input
                      type="text"
                      placeholder="Value"
                      className={INPUT_CLASS}
                      {...register(`customFields.${idx}.value`)}
                    />
                    <button
                      type="button"
                      onClick={() => customArray.remove(idx)}
                      aria-label="Remove custom field"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] text-[#A1A1AA] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Groups & Tags */}
              <div className="space-y-4 border-t border-[#E4E4E7] pt-5">
                <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                  Groups & Tags
                </h3>

                {availableGroups.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {availableGroups.map((group) => {
                      const active = currentGroups.includes(group._id);
                      return (
                        <button
                          key={group._id}
                          type="button"
                          onClick={() => toggleGroup(group._id)}
                          className={cn(
                            'inline-flex items-center rounded-[6px] border px-2.5 py-1 text-[12.5px] transition-colors duration-150',
                            active
                              ? 'border-[#2563EB] bg-[#EFF6FF] font-medium text-[#1D4ED8]'
                              : 'border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F5F6F8]'
                          )}
                        >
                          {group.name}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="contact-tags-input"
                    className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
                  >
                    Tags (press Enter to add)
                  </label>
                  <input
                    id="contact-tags-input"
                    type="text"
                    value={tagDraft}
                    placeholder="e.g. Enterprise, Renewal"
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        addTag(tagDraft);
                      }
                    }}
                    onBlur={() => addTag(tagDraft)}
                    className={INPUT_CLASS}
                  />
                  {currentTags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {currentTags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-[6px] border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 text-[12px] text-[#3F3F46]"
                        >
                          #{tag}
                          <button
                            type="button"
                            onClick={() =>
                              setValue(
                                'tags',
                                currentTags.filter((t) => t !== tag)
                              )
                            }
                            aria-label={`Remove tag ${tag}`}
                            className="text-[#71717A] hover:text-[#18181B]"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Notes & Favorite */}
              <div className="space-y-4 border-t border-[#E4E4E7] pt-5">
                <div>
                  <label
                    htmlFor="contact-notes"
                    className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
                  >
                    Notes
                  </label>
                  <textarea
                    id="contact-notes"
                    rows={4}
                    placeholder="Account context, communication preferences, or renewal notes..."
                    className="w-full rounded-[6px] border border-[#E4E4E7] bg-white px-3 py-2 text-[13.5px] text-[#18181B] placeholder:text-[#A1A1AA] transition-colors duration-150 hover:border-[#D4D4D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 focus-visible:border-[#2563EB]"
                    {...register('notes')}
                  />
                </div>

                <Controller
                  name="isFavorite"
                  control={control}
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-[13.5px] text-[#18181B]">
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                      <span>Add to favorites</span>
                    </label>
                  )}
                />
              </div>
            </div>

            <div className="sticky bottom-0 flex items-center justify-end gap-2.5 border-t border-[#E4E4E7] bg-white px-6 py-4">
              <Button
                variant="secondary"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? 'Saving...'
                  : isEditing
                    ? 'Save Changes'
                    : 'Save Contact'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
