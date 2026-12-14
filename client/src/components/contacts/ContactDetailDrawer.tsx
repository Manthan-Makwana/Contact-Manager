import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  BellPlus,
  Building2,
  Cake,
  Calendar,
  Camera,
  Copy,
  Download,
  ExternalLink,
  Globe,
  History,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  QrCode,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { CategoryBadge } from '@/components/ui/CategoryBadge';
import {
  buildGoogleMapsHref,
  buildWhatsAppHref,
  cn,
  formatBirthdayDisplay,
  formatDateTime,
} from '@/lib/format';
import type { Contact, ContactActivity } from '@/types/contact';

interface ContactDetailDrawerProps {
  contact: Contact | null;
  activities: ContactActivity[];
  timezone?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (contact: Contact) => void;
  onDelete: (contact: Contact) => void;
  onToggleFavorite: (contact: Contact) => void;
  onCopy: (value: string, label: string) => void;
  onDownloadVCard: (contact: Contact) => void;
  onOpenQrShare: (contact: Contact) => void;
  onOpenAddReminder: (contact: Contact) => void;
  onUploadAvatar: (contactId: string, file: File) => Promise<void>;
  onRemoveAvatar: (contactId: string) => Promise<void>;
}

export function ContactDetailDrawer({
  contact,
  activities,
  timezone,
  open,
  onOpenChange,
  onEdit,
  onDelete,
  onToggleFavorite,
  onCopy,
  onDownloadVCard,
  onOpenQrShare,
  onOpenAddReminder,
  onUploadAvatar,
  onRemoveAvatar,
}: ContactDetailDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const primaryPhone =
    contact?.phones?.find((p) => p.isPrimary)?.value ||
    contact?.phones?.[0]?.value ||
    contact?.phone ||
    '';

  const primaryEmail =
    contact?.emails?.find((e) => e.isPrimary)?.value ||
    contact?.emails?.[0]?.value ||
    contact?.email ||
    '';

  const emailsList =
    contact?.emails && contact.emails.length > 0
      ? contact.emails
      : contact?.email
        ? [{ label: 'Work', value: contact.email, isPrimary: true }]
        : [];

  const phonesList =
    contact?.phones && contact.phones.length > 0
      ? contact.phones
      : contact?.phone
        ? [{ label: 'Work', value: contact.phone, isPrimary: true }]
        : [];

  const addressesList =
    contact?.addresses && contact.addresses.length > 0
      ? contact.addresses
      : contact?.address
        ? [
            {
              label: 'Office',
              street: contact.address,
              city: '',
              state: '',
              postalCode: '',
              country: '',
              formatted: contact.address,
            },
          ]
        : [];

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !contact) return;
    setUploadingPhoto(true);
    try {
      await onUploadAvatar(contact._id, file);
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="cx-overlay fixed inset-0 z-40 bg-[#18181B]/20" />
        <Dialog.Content
          aria-describedby={undefined}
          className="cx-drawer-right fixed inset-0 z-50 flex flex-col bg-white shadow-[-8px_0_32px_rgba(24,24,27,0.08)] focus:outline-none sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[440px] sm:border-l sm:border-[#E4E4E7]"
        >
          {contact && (
            <>
              <div className="flex items-center justify-between border-b border-[#E4E4E7] px-6 py-4">
                <Dialog.Title className="text-[13px] font-medium text-[#71717A]">
                  Contact Details
                </Dialog.Title>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onOpenQrShare(contact)}
                    aria-label="Share via QR code"
                    title="Share via QR code"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#71717A] transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#18181B]"
                  >
                    <QrCode className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadVCard(contact)}
                    aria-label="Download vCard"
                    title="Download vCard (.vcf)"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#71717A] transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#18181B]"
                  >
                    <Download className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Close contact details"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#71717A] transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/35"
                    >
                      <X className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </Dialog.Close>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-6">
                {/* Identity header */}
                <div className="flex items-start gap-4">
                  <div className="relative group">
                    <Avatar
                      firstName={contact.firstName}
                      lastName={contact.lastName}
                      avatarUrl={contact.avatarUrl}
                      size="xl"
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Upload profile photo"
                      title="Upload profile photo"
                      className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-[#E4E4E7] bg-white text-[#52525B] shadow-xs transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#18181B]"
                    >
                      <Camera className="h-3 w-3" strokeWidth={1.75} />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[18px] font-semibold text-[#18181B] leading-6 tracking-[-0.01em]">
                      {contact.firstName} {contact.lastName}
                    </h2>
                    {(contact.jobTitle || contact.company) && (
                      <p className="mt-1 text-[13.5px] text-[#71717A] leading-5">
                        {[contact.jobTitle, contact.company]
                          .filter(Boolean)
                          .join(' at ')}
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <CategoryBadge category={contact.category} />
                      {(contact.groups ?? []).map((g) => (
                        <span
                          key={g._id}
                          className="inline-flex items-center rounded-[6px] border border-[#E4E4E7] bg-white px-2 py-0.5 text-[11.5px] font-medium text-[#52525B]"
                        >
                          {g.name}
                        </span>
                      ))}
                    </div>
                    {contact.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => onRemoveAvatar(contact._id)}
                        className="mt-1.5 text-[11.5px] text-[#71717A] hover:text-[#DC2626]"
                      >
                        Remove photo
                      </button>
                    )}
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="mt-5 flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onToggleFavorite(contact)}
                    className="flex-1"
                  >
                    <Star
                      className={cn(
                        'h-3.5 w-3.5',
                        contact.isFavorite
                          ? 'fill-[#2563EB] text-[#2563EB]'
                          : 'text-[#71717A]'
                      )}
                      strokeWidth={1.75}
                    />
                    {contact.isFavorite ? 'Favorited' : 'Favorite'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onEdit(contact)}
                    className="flex-1"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
                    Edit
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onOpenAddReminder(contact)}
                    title="Add reminder"
                    aria-label="Add reminder"
                    className="px-2.5"
                  >
                    <BellPlus className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onDelete(contact)}
                    aria-label="Delete contact"
                    className="px-2.5 text-[#DC2626] hover:bg-[#FEF2F2] hover:border-[#FECACA]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </Button>
                </div>

                {/* Quick Communication Shortcuts */}
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {primaryPhone ? (
                    <a
                      href={`tel:${primaryPhone}`}
                      className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-2 text-[12.5px] font-medium text-[#18181B] transition-colors duration-150 hover:bg-[#F5F6F8]"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
                      Call
                    </a>
                  ) : (
                    <span className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-2 text-[12.5px] text-[#A1A1AA]">
                      <Phone className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Call
                    </span>
                  )}

                  {primaryEmail ? (
                    <a
                      href={`mailto:${primaryEmail}`}
                      className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-2 text-[12.5px] font-medium text-[#18181B] transition-colors duration-150 hover:bg-[#F5F6F8]"
                    >
                      <Mail className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
                      Email
                    </a>
                  ) : (
                    <span className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-2 text-[12.5px] text-[#A1A1AA]">
                      <Mail className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Email
                    </span>
                  )}

                  {primaryPhone ? (
                    <a
                      href={buildWhatsAppHref(primaryPhone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-2 text-[12.5px] font-medium text-[#18181B] transition-colors duration-150 hover:bg-[#F5F6F8]"
                    >
                      <MessageCircle
                        className="h-3.5 w-3.5 text-[#15803D]"
                        strokeWidth={1.75}
                      />
                      WhatsApp
                    </a>
                  ) : (
                    <span className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-2 text-[12.5px] text-[#A1A1AA]">
                      <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
                      WhatsApp
                    </span>
                  )}
                </div>

                {/* Contact Information */}
                <section className="mt-6 border-t border-[#E4E4E7] pt-5">
                  <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Contact Information
                  </h3>
                  <dl className="mt-3.5 space-y-3.5">
                    {emailsList.map((entry, idx) => (
                      <div
                        key={`em-${idx}`}
                        className="flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Mail
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]"
                            strokeWidth={1.6}
                          />
                          <div className="min-w-0">
                            <dt className="text-[12px] text-[#71717A]">
                              Email ({entry.label || 'Work'})
                            </dt>
                            <dd className="mt-0.5 truncate text-[13.5px] text-[#18181B]">
                              <a
                                href={`mailto:${entry.value}`}
                                className="hover:text-[#2563EB] hover:underline"
                              >
                                {entry.value}
                              </a>
                            </dd>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onCopy(entry.value, 'Email address')}
                          aria-label="Copy email address"
                          className="rounded-[6px] p-1.5 text-[#A1A1AA] transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#18181B]"
                        >
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    ))}

                    {phonesList.length > 0 ? (
                      phonesList.map((entry, idx) => (
                        <div
                          key={`ph-${idx}`}
                          className="flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <Phone
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]"
                              strokeWidth={1.6}
                            />
                            <div className="min-w-0">
                              <dt className="text-[12px] text-[#71717A]">
                                Phone ({entry.label || 'Work'})
                              </dt>
                              <dd className="mt-0.5 text-[13.5px] text-[#18181B] tabular-nums">
                                <a
                                  href={`tel:${entry.value}`}
                                  className="hover:text-[#2563EB] hover:underline"
                                >
                                  {entry.value}
                                </a>
                              </dd>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onCopy(entry.value, 'Phone number')}
                            aria-label="Copy phone number"
                            className="rounded-[6px] p-1.5 text-[#A1A1AA] transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#18181B]"
                          >
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="flex items-start gap-2.5">
                        <Phone
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]"
                          strokeWidth={1.6}
                        />
                        <div>
                          <dt className="text-[12px] text-[#71717A]">Phone</dt>
                          <dd className="mt-0.5 text-[13.5px] text-[#A1A1AA]">
                            Not provided
                          </dd>
                        </div>
                      </div>
                    )}

                    {addressesList.length > 0 ? (
                      addressesList.map((entry, idx) => (
                        <div
                          key={`addr-${idx}`}
                          className="flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <MapPin
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]"
                              strokeWidth={1.6}
                            />
                            <div className="min-w-0">
                              <dt className="text-[12px] text-[#71717A]">
                                Address ({entry.label || 'Office'})
                              </dt>
                              <dd className="mt-0.5 text-[13.5px] text-[#18181B] leading-5">
                                {entry.formatted}
                              </dd>
                            </div>
                          </div>
                          <a
                            href={buildGoogleMapsHref(entry.formatted)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open in Google Maps"
                            title="Open in Google Maps"
                            className="rounded-[6px] p-1.5 text-[#A1A1AA] transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#2563EB]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                          </a>
                        </div>
                      ))
                    ) : (
                      <div className="flex items-start gap-2.5">
                        <MapPin
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]"
                          strokeWidth={1.6}
                        />
                        <div>
                          <dt className="text-[12px] text-[#71717A]">Address</dt>
                          <dd className="mt-0.5 text-[13.5px] text-[#A1A1AA]">
                            Not provided
                          </dd>
                        </div>
                      </div>
                    )}
                  </dl>
                </section>

                {/* Organization, Web & Birthday */}
                <section className="mt-6 border-t border-[#E4E4E7] pt-5">
                  <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Profile & Links
                  </h3>
                  <dl className="mt-3.5 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <Building2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]"
                        strokeWidth={1.6}
                      />
                      <div>
                        <dt className="text-[12px] text-[#71717A]">Company & Role</dt>
                        <dd className="mt-0.5 text-[13.5px] text-[#18181B]">
                          {contact.company || contact.jobTitle
                            ? [contact.company, contact.jobTitle]
                                .filter(Boolean)
                                .join(' · ')
                            : '—'}
                        </dd>
                      </div>
                    </div>

                    {contact.birthday && (
                      <div className="flex items-start gap-2.5">
                        <Cake
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]"
                          strokeWidth={1.6}
                        />
                        <div>
                          <dt className="text-[12px] text-[#71717A]">Birthday</dt>
                          <dd className="mt-0.5 text-[13.5px] text-[#18181B]">
                            {formatBirthdayDisplay(contact.birthday)}
                          </dd>
                        </div>
                      </div>
                    )}

                    {contact.website && (
                      <div className="flex items-start gap-2.5">
                        <Globe
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#A1A1AA]"
                          strokeWidth={1.6}
                        />
                        <div className="min-w-0">
                          <dt className="text-[12px] text-[#71717A]">Website</dt>
                          <dd className="mt-0.5 truncate text-[13.5px]">
                            <a
                              href={contact.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#2563EB] hover:underline"
                            >
                              {contact.website}
                            </a>
                          </dd>
                        </div>
                      </div>
                    )}

                    {contact.socialLinks && contact.socialLinks.length > 0 && (
                      <div className="pt-1">
                        <dt className="text-[12px] text-[#71717A]">
                          Social Profiles
                        </dt>
                        <dd className="mt-1.5 flex flex-wrap gap-1.5">
                          {contact.socialLinks.map((link, idx) => (
                            <a
                              key={idx}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-2.5 py-1 text-[12px] font-medium text-[#18181B] transition-colors duration-150 hover:bg-[#F5F6F8]"
                            >
                              {link.platform}
                              <ExternalLink className="h-3 w-3 text-[#71717A]" />
                            </a>
                          ))}
                        </dd>
                      </div>
                    )}

                    {contact.tags && contact.tags.length > 0 && (
                      <div className="pt-1">
                        <dt className="text-[12px] text-[#71717A]">Tags</dt>
                        <dd className="mt-1.5 flex flex-wrap gap-1.5">
                          {contact.tags.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center rounded-[6px] border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 text-[12px] text-[#52525B]"
                            >
                              #{tag}
                            </span>
                          ))}
                        </dd>
                      </div>
                    )}

                    {contact.customFields && contact.customFields.length > 0 && (
                      <div className="pt-1 space-y-2">
                        <dt className="text-[12px] text-[#71717A]">
                          Custom Fields
                        </dt>
                        {contact.customFields.map((field, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-3 py-1.5 text-[12.5px]"
                          >
                            <span className="text-[#71717A]">{field.key}</span>
                            <span className="font-medium text-[#18181B]">
                              {field.value || '—'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </dl>
                </section>

                {/* Notes */}
                <section className="mt-6 border-t border-[#E4E4E7] pt-5">
                  <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Notes
                  </h3>
                  <p className="mt-2.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-[#3F3F46]">
                    {contact.notes || (
                      <span className="text-[#A1A1AA]">No notes recorded.</span>
                    )}
                  </p>
                </section>

                {/* Activity Timeline */}
                <section className="mt-6 border-t border-[#E4E4E7] pt-5">
                  <div className="flex items-center gap-1.5">
                    <History className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
                    <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                      Activity Timeline
                    </h3>
                  </div>
                  {activities.length === 0 ? (
                    <p className="mt-2.5 text-[12.5px] text-[#A1A1AA]">
                      No activity recorded yet.
                    </p>
                  ) : (
                    <ol className="mt-3 space-y-2.5">
                      {activities.slice(0, 12).map((act) => (
                        <li
                          key={act._id}
                          className="flex items-start justify-between gap-3 text-[12.5px]"
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" />
                            <span className="text-[#3F3F46]">{act.summary}</span>
                          </div>
                          <span className="shrink-0 text-[11.5px] text-[#A1A1AA] tabular-nums">
                            {formatDateTime(act.createdAt, timezone)}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                {/* Timestamps */}
                <section className="mt-6 border-t border-[#E4E4E7] pt-5">
                  <h3 className="text-[12px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                    Record Metadata
                  </h3>
                  <dl className="mt-3 space-y-2 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-1.5 text-[#71717A]">
                        <Calendar className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.6} />
                        Created
                      </dt>
                      <dd className="text-[#18181B] tabular-nums">
                        {formatDateTime(contact.createdAt, timezone)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-1.5 text-[#71717A]">
                        <Calendar className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.6} />
                        Last updated
                      </dt>
                      <dd className="text-[#18181B] tabular-nums">
                        {formatDateTime(contact.updatedAt, timezone)}
                      </dd>
                    </div>
                  </dl>
                </section>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
