import { useMemo } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  MoreHorizontal,
  Pencil,
  Plus,
  QrCode,
  SearchX,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { CategoryBadge } from '@/components/ui/CategoryBadge';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { cn } from '@/lib/format';
import type { Contact, PaginationMeta } from '@/types/contact';

interface ContactsTableProps {
  contacts: Contact[];
  loading: boolean;
  selectedIds: Record<string, boolean>;
  activeContactId: string | null;
  showJobTitleInTable: boolean;
  visibleColumns: string[];
  viewMode: 'list' | 'grid';
  pagination: PaginationMeta;
  hasActiveFilters: boolean;
  onToggleSelect: (id: string, checked: boolean) => void;
  onToggleSelectAll: (checked: boolean) => void;
  onSelectContact: (contact: Contact) => void;
  onEditContact: (contact: Contact) => void;
  onDeleteContact: (contact: Contact) => void;
  onToggleFavorite: (contact: Contact) => void;
  onCopyEmail: (email: string) => void;
  onDownloadVCard: (contact: Contact) => void;
  onOpenQrShare: (contact: Contact) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (limit: number) => void;
  onAddContact: () => void;
  onClearFilters: () => void;
  onSeedSample?: () => void;
}

const columnHelper = createColumnHelper<Contact>();

const PAGE_SIZE_OPTIONS = [
  { value: '10', label: '10 / page' },
  { value: '25', label: '25 / page' },
  { value: '50', label: '50 / page' },
];

function ContactRowMenu({
  contact,
  onSelectContact,
  onEditContact,
  onToggleFavorite,
  onCopyEmail,
  onDownloadVCard,
  onOpenQrShare,
  onDeleteContact,
}: {
  contact: Contact;
  onSelectContact: (contact: Contact) => void;
  onEditContact: (contact: Contact) => void;
  onToggleFavorite: (contact: Contact) => void;
  onCopyEmail: (email: string) => void;
  onDownloadVCard: (contact: Contact) => void;
  onOpenQrShare: (contact: Contact) => void;
  onDeleteContact: (contact: Contact) => void;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          aria-label={`Actions for ${contact.firstName} ${contact.lastName}`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#71717A] transition-colors duration-150 hover:bg-[#EAECEF] hover:text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/35"
        >
          <MoreHorizontal className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          onClick={(e) => e.stopPropagation()}
          className="z-50 min-w-[192px] rounded-[8px] border border-[#E4E4E7] bg-white p-1 shadow-[0_6px_20px_rgba(24,24,27,0.08)]"
        >
          <DropdownMenu.Item
            onSelect={() => onSelectContact(contact)}
            className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none transition-colors duration-100 data-[highlighted]:bg-[#F5F6F8]"
          >
            <Eye className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
            View details
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={() => onEditContact(contact)}
            className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none transition-colors duration-100 data-[highlighted]:bg-[#F5F6F8]"
          >
            <Pencil className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
            Edit contact
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={() => onToggleFavorite(contact)}
            className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none transition-colors duration-100 data-[highlighted]:bg-[#F5F6F8]"
          >
            <Star
              className={cn(
                'h-3.5 w-3.5',
                contact.isFavorite ? 'fill-[#2563EB] text-[#2563EB]' : 'text-[#71717A]'
              )}
              strokeWidth={1.75}
            />
            {contact.isFavorite ? 'Remove favorite' : 'Mark favorite'}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={() => onCopyEmail(contact.email)}
            className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none transition-colors duration-100 data-[highlighted]:bg-[#F5F6F8]"
          >
            <Copy className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
            Copy email
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={() => onOpenQrShare(contact)}
            className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none transition-colors duration-100 data-[highlighted]:bg-[#F5F6F8]"
          >
            <QrCode className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
            Share QR code
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={() => onDownloadVCard(contact)}
            className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none transition-colors duration-100 data-[highlighted]:bg-[#F5F6F8]"
          >
            <Download className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
            Download vCard
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="my-1 h-px bg-[#E4E4E7]" />

          <DropdownMenu.Item
            onSelect={() => onDeleteContact(contact)}
            className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#DC2626] outline-none transition-colors duration-100 data-[highlighted]:bg-[#FEF2F2]"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            Move to Trash
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function TableSkeleton() {
  return (
    <div className="divide-y divide-[#E4E4E7]">
      {Array.from({ length: 8 }).map((_, idx) => (
        <div key={idx} className="flex h-[62px] items-center gap-4 px-4">
          <div className="h-4 w-4 rounded-[4px] bg-[#F4F4F5] animate-pulse" />
          <div className="flex flex-1 items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-[#F4F4F5] animate-pulse" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-32 rounded bg-[#F4F4F5] animate-pulse" />
              <div className="h-2.5 w-24 rounded bg-[#F4F4F5] animate-pulse" />
            </div>
          </div>
          <div className="hidden sm:block h-3.5 w-44 rounded bg-[#F4F4F5] animate-pulse" />
          <div className="hidden lg:block h-3.5 w-28 rounded bg-[#F4F4F5] animate-pulse" />
          <div className="hidden md:block h-5 w-16 rounded-[6px] bg-[#F4F4F5] animate-pulse" />
          <div className="h-4 w-4 rounded bg-[#F4F4F5] animate-pulse" />
          <div className="h-4 w-6 rounded bg-[#F4F4F5] animate-pulse" />
        </div>
      ))}
    </div>
  );
}

export function ContactsTable({
  contacts,
  loading,
  selectedIds,
  activeContactId,
  showJobTitleInTable,
  visibleColumns,
  viewMode,
  pagination,
  hasActiveFilters,
  onToggleSelect,
  onToggleSelectAll,
  onSelectContact,
  onEditContact,
  onDeleteContact,
  onToggleFavorite,
  onCopyEmail,
  onDownloadVCard,
  onOpenQrShare,
  onPageChange,
  onPageSizeChange,
  onAddContact,
  onClearFilters,
  onSeedSample,
}: ContactsTableProps) {
  const allOnPageSelected =
    contacts.length > 0 && contacts.every((c) => Boolean(selectedIds[c._id]));
  const someOnPageSelected =
    contacts.some((c) => Boolean(selectedIds[c._id])) && !allOnPageSelected;

  const isVisible = (colId: string) => visibleColumns.includes(colId);

  const columns = useMemo(() => {
    const cols = [
      columnHelper.display({
        id: 'select',
        header: () => (
          <div className="flex items-center justify-center">
            <Checkbox
              aria-label="Select all contacts on page"
              checked={
                allOnPageSelected
                  ? true
                  : someOnPageSelected
                    ? 'indeterminate'
                    : false
              }
              onCheckedChange={onToggleSelectAll}
            />
          </div>
        ),
        cell: ({ row }) => (
          <div
            className="flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <Checkbox
              aria-label={`Select ${row.original.firstName} ${row.original.lastName}`}
              checked={Boolean(selectedIds[row.original._id])}
              onCheckedChange={(checked) =>
                onToggleSelect(row.original._id, checked)
              }
            />
          </div>
        ),
        meta: { className: 'w-11 pl-4 pr-2' },
      }),
      columnHelper.accessor((row) => `${row.firstName} ${row.lastName}`, {
        id: 'name',
        header: 'Name',
        cell: ({ row }) => {
          const c = row.original;
          return (
            <div className="flex items-center gap-3 min-w-0">
              <Avatar
                firstName={c.firstName}
                lastName={c.lastName}
                avatarUrl={c.avatarUrl}
                size="md"
              />
              <div className="min-w-0">
                <div className="truncate text-[13.5px] font-medium text-[#18181B] leading-5">
                  {c.firstName} {c.lastName}
                </div>
                {showJobTitleInTable && c.jobTitle && (
                  <div className="truncate text-[12px] text-[#71717A] leading-4">
                    {c.jobTitle}
                  </div>
                )}
              </div>
            </div>
          );
        },
        meta: { className: 'min-w-[200px] px-3' },
      }),
    ];

    if (isVisible('email')) {
      cols.push(
        columnHelper.accessor('email', {
          header: 'Email',
          cell: (info) => (
            <span className="block max-w-[220px] truncate text-[13px] text-[#52525B]">
              {info.getValue()}
            </span>
          ),
          meta: { className: 'px-3' },
        }) as never
      );
    }

    if (isVisible('phone')) {
      cols.push(
        columnHelper.accessor('phone', {
          header: 'Phone',
          cell: (info) => (
            <span className="whitespace-nowrap text-[13px] text-[#52525B] tabular-nums">
              {info.getValue() || '—'}
            </span>
          ),
          meta: { className: 'hidden xl:table-cell px-3' },
        }) as never
      );
    }

    if (isVisible('company')) {
      cols.push(
        columnHelper.accessor('company', {
          header: 'Company',
          cell: (info) => (
            <span className="block max-w-[170px] truncate text-[13px] text-[#18181B]">
              {info.getValue() || '—'}
            </span>
          ),
          meta: { className: 'hidden lg:table-cell px-3' },
        }) as never
      );
    }

    if (isVisible('category')) {
      cols.push(
        columnHelper.accessor('category', {
          header: 'Category',
          cell: (info) => <CategoryBadge category={info.getValue()} />,
          meta: { className: 'px-3' },
        }) as never
      );
    }

    if (isVisible('groups')) {
      cols.push(
        columnHelper.display({
          id: 'groups',
          header: 'Groups',
          cell: ({ row }) => {
            const groups = row.original.groups ?? [];
            if (groups.length === 0) {
              return <span className="text-[12px] text-[#A1A1AA]">—</span>;
            }
            return (
              <div className="flex flex-wrap gap-1 max-w-[160px]">
                <span className="truncate rounded-[5px] border border-[#E4E4E7] bg-white px-1.5 py-0.5 text-[11.5px] text-[#52525B]">
                  {groups[0].name}
                </span>
                {groups.length > 1 && (
                  <span className="text-[11px] text-[#71717A] self-center">
                    +{groups.length - 1}
                  </span>
                )}
              </div>
            );
          },
          meta: { className: 'hidden xl:table-cell px-3' },
        }) as never
      );
    }

    if (isVisible('favorite')) {
      cols.push(
        columnHelper.accessor('isFavorite', {
          header: () => <span className="sr-only">Favorite</span>,
          cell: ({ row }) => {
            const c = row.original;
            return (
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(c);
                  }}
                  aria-label={
                    c.isFavorite
                      ? `Remove ${c.firstName} ${c.lastName} from favorites`
                      : `Mark ${c.firstName} ${c.lastName} as favorite`
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#A1A1AA] transition-colors duration-150 hover:bg-[#EAECEF] hover:text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/35"
                >
                  <Star
                    className={cn(
                      'h-4 w-4 transition-colors duration-150',
                      c.isFavorite
                        ? 'fill-[#2563EB] text-[#2563EB]'
                        : 'text-[#A1A1AA]'
                    )}
                    strokeWidth={1.65}
                  />
                </button>
              </div>
            );
          },
          meta: { className: 'w-12 px-2 text-center' },
        }) as never
      );
    }

    cols.push(
      columnHelper.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="flex items-center justify-end pr-2">
            <ContactRowMenu
              contact={row.original}
              onSelectContact={onSelectContact}
              onEditContact={onEditContact}
              onToggleFavorite={onToggleFavorite}
              onCopyEmail={onCopyEmail}
              onDownloadVCard={onDownloadVCard}
              onOpenQrShare={onOpenQrShare}
              onDeleteContact={onDeleteContact}
            />
          </div>
        ),
        meta: { className: 'w-14 pr-3 pl-1 text-right' },
      })
    );

    return cols;
  }, [
    allOnPageSelected,
    someOnPageSelected,
    selectedIds,
    showJobTitleInTable,
    visibleColumns,
    onToggleSelectAll,
    onToggleSelect,
    onToggleFavorite,
    onSelectContact,
    onEditContact,
    onCopyEmail,
    onDownloadVCard,
    onOpenQrShare,
    onDeleteContact,
  ]);

  const table = useReactTable({
    data: contacts,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const startItem =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.total, pagination.page * pagination.limit);

  if (loading) {
    return (
      <div className="overflow-hidden rounded-[8px] border border-[#E4E4E7] bg-white">
        <TableSkeleton />
      </div>
    );
  }

  if (contacts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[8px] border border-[#E4E4E7] bg-white px-6 py-16 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#E4E4E7] bg-[#F9FAFB] text-[#71717A]">
          {hasActiveFilters ? (
            <SearchX className="h-5 w-5" strokeWidth={1.6} />
          ) : (
            <Users className="h-5 w-5" strokeWidth={1.6} />
          )}
        </div>
        <h3 className="mt-4 text-[16px] font-semibold text-[#18181B]">
          {hasActiveFilters ? 'No matching contacts' : 'No contacts in this directory'}
        </h3>
        <p className="mt-1.5 max-w-sm text-[13.5px] text-[#71717A]">
          {hasActiveFilters
            ? 'Try adjusting your search query or filters to locate the contact.'
            : 'Add your first contact, import a file, or load sample enterprise records.'}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {hasActiveFilters ? (
            <Button variant="secondary" onClick={onClearFilters}>
              Clear filters
            </Button>
          ) : (
            <>
              <Button variant="primary" onClick={onAddContact}>
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                Add Contact
              </Button>
              {onSeedSample && (
                <Button variant="secondary" onClick={onSeedSample}>
                  Load sample contacts
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[8px] border border-[#E4E4E7] bg-white">
      {viewMode === 'grid' ? (
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {contacts.map((c) => {
            const isSelected = Boolean(selectedIds[c._id]);
            return (
              <div
                key={c._id}
                onClick={() => onSelectContact(c)}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectContact(c);
                  }
                }}
                className={cn(
                  'flex cursor-pointer flex-col justify-between rounded-[8px] border p-4 transition-colors duration-150',
                  isSelected
                    ? 'border-[#2563EB] bg-[#F5F6F8]'
                    : 'border-[#E4E4E7] bg-white hover:bg-[#F5F6F8]'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      firstName={c.firstName}
                      lastName={c.lastName}
                      avatarUrl={c.avatarUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-medium text-[#18181B]">
                        {c.firstName} {c.lastName}
                      </div>
                      <div className="truncate text-[12px] text-[#71717A]">
                        {[c.jobTitle, c.company].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Checkbox
                      aria-label={`Select ${c.firstName} ${c.lastName}`}
                      checked={isSelected}
                      onCheckedChange={(checked) => onToggleSelect(c._id, checked)}
                    />
                    <ContactRowMenu
                      contact={c}
                      onSelectContact={onSelectContact}
                      onEditContact={onEditContact}
                      onToggleFavorite={onToggleFavorite}
                      onCopyEmail={onCopyEmail}
                      onDownloadVCard={onDownloadVCard}
                      onOpenQrShare={onOpenQrShare}
                      onDeleteContact={onDeleteContact}
                    />
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-[12.5px] text-[#52525B]">
                  <div className="truncate">{c.email}</div>
                  {c.phone && <div className="tabular-nums">{c.phone}</div>}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E4E4E7] pt-2.5">
                  <CategoryBadge category={c.category} />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(c);
                    }}
                    aria-label={c.isFavorite ? 'Remove favorite' : 'Mark favorite'}
                    className="rounded-[6px] p-1 text-[#A1A1AA] hover:bg-[#EAECEF]"
                  >
                    <Star
                      className={cn(
                        'h-4 w-4',
                        c.isFavorite ? 'fill-[#2563EB] text-[#2563EB]' : 'text-[#A1A1AA]'
                      )}
                      strokeWidth={1.65}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Table */}
          <div className="hidden md:block overflow-x-auto max-h-[calc(100vh-300px)] overflow-y-auto">
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 z-10 border-b border-[#E4E4E7] bg-[#FAFAFA]">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      const metaClass =
                        (header.column.columnDef.meta as { className?: string } | undefined)
                          ?.className ?? '';
                      return (
                        <th
                          key={header.id}
                          scope="col"
                          className={cn(
                            'h-10 text-[12px] font-medium text-[#71717A] tracking-[0.01em] whitespace-nowrap select-none',
                            metaClass
                          )}
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-[#E4E4E7]">
                {table.getRowModel().rows.map((row) => {
                  const c = row.original;
                  const isSelected = Boolean(selectedIds[c._id]);
                  const isActive = activeContactId === c._id;
                  return (
                    <tr
                      key={row.id}
                      data-contact-row="true"
                      onClick={() => onSelectContact(c)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectContact(c);
                        } else if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          const next = e.currentTarget.nextElementSibling as HTMLElement | null;
                          next?.focus();
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          const prev = e.currentTarget.previousElementSibling as HTMLElement | null;
                          prev?.focus();
                        }
                      }}
                      className={cn(
                        'h-[62px] cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:bg-[#F5F6F8]',
                        isActive
                          ? 'bg-[#EFF6FF]/60'
                          : isSelected
                            ? 'bg-[#F5F6F8]'
                            : 'bg-white hover:bg-[#F5F6F8]'
                      )}
                    >
                      {row.getVisibleCells().map((cell) => {
                        const metaClass =
                          (cell.column.columnDef.meta as { className?: string } | undefined)
                            ?.className ?? '';
                        return (
                          <td
                            key={cell.id}
                            className={cn('align-middle', metaClass)}
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext()
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Compact Contact List */}
          <div className="divide-y divide-[#E4E4E7] md:hidden">
            {contacts.map((c) => {
              const isSelected = Boolean(selectedIds[c._id]);
              return (
                <div
                  key={c._id}
                  onClick={() => onSelectContact(c)}
                  className={cn(
                    'flex items-center justify-between gap-3 px-3.5 py-3 transition-colors duration-150',
                    isSelected ? 'bg-[#F5F6F8]' : 'bg-white hover:bg-[#F5F6F8]'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        aria-label={`Select ${c.firstName} ${c.lastName}`}
                        checked={isSelected}
                        onCheckedChange={(checked) => onToggleSelect(c._id, checked)}
                      />
                    </div>
                    <Avatar
                      firstName={c.firstName}
                      lastName={c.lastName}
                      avatarUrl={c.avatarUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[14px] font-medium text-[#18181B]">
                          {c.firstName} {c.lastName}
                        </span>
                        <CategoryBadge category={c.category} />
                      </div>
                      <div className="truncate text-[12.5px] text-[#71717A]">
                        {c.company ? `${c.company} · ` : ''}
                        {c.email}
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex shrink-0 items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(c)}
                      aria-label={c.isFavorite ? 'Remove favorite' : 'Mark favorite'}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#A1A1AA] hover:bg-[#EAECEF]"
                    >
                      <Star
                        className={cn(
                          'h-4 w-4',
                          c.isFavorite
                            ? 'fill-[#2563EB] text-[#2563EB]'
                            : 'text-[#A1A1AA]'
                        )}
                        strokeWidth={1.65}
                      />
                    </button>
                    <ContactRowMenu
                      contact={c}
                      onSelectContact={onSelectContact}
                      onEditContact={onEditContact}
                      onToggleFavorite={onToggleFavorite}
                      onCopyEmail={onCopyEmail}
                      onDownloadVCard={onDownloadVCard}
                      onOpenQrShare={onOpenQrShare}
                      onDeleteContact={onDeleteContact}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Pagination Footer */}
      <div className="flex flex-col gap-3 border-t border-[#E4E4E7] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 text-[12.5px] text-[#71717A]">
          <span className="tabular-nums">
            Showing <span className="font-medium text-[#18181B]">{startItem}</span>–
            <span className="font-medium text-[#18181B]">{endItem}</span> of{' '}
            <span className="font-medium text-[#18181B]">{pagination.total}</span>
          </span>
          <Select
            aria-label="Rows per page"
            value={String(pagination.limit)}
            onValueChange={(val) => onPageSizeChange(Number(val))}
            options={PAGE_SIZE_OPTIONS}
            className="h-8 w-[108px] text-[12.5px]"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onPageChange(pagination.page - 1)}
            disabled={pagination.page <= 1}
          >
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
            Previous
          </Button>
          <span className="px-2 text-[12.5px] text-[#71717A] tabular-nums">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onPageChange(pagination.page + 1)}
            disabled={pagination.page >= pagination.totalPages}
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Button>
        </div>
      </div>
    </div>
  );
}
