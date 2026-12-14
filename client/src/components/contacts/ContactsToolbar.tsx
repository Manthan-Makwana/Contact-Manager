import { useState, type RefObject } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Columns3,
  Download,
  FolderPlus,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { cn } from '@/lib/format';
import {
  CONTACT_CATEGORIES,
  type ContactGroup,
  type SortField,
  type SortOrder,
} from '@/types/contact';

interface ContactsToolbarProps {
  searchInputRef?: RefObject<HTMLInputElement>;
  searchInput: string;
  onSearchChange: (value: string) => void;
  categoryFilter: string;
  onCategoryChange: (value: string) => void;
  groupFilter: string;
  onGroupFilterChange: (value: string) => void;
  tagFilter: string;
  onTagFilterChange: (value: string) => void;
  createdFrom: string;
  createdTo: string;
  onDateRangeChange: (from: string, to: string) => void;
  availableGroups: ContactGroup[];
  availableTags: Array<{ name: string; count: number }>;
  sortValue: string;
  onSortChange: (sortBy: SortField, sortOrder: SortOrder) => void;
  viewMode: 'list' | 'grid';
  onViewModeChange: (mode: 'list' | 'grid') => void;
  visibleColumns: string[];
  onToggleColumn: (col: string) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  selectedCount: number;
  onClearSelection: () => void;
  onBulkExport: (format: 'csv' | 'xlsx' | 'vcf') => void;
  onBulkAssignGroup: (groupId: string) => void;
  onBulkDelete: () => void;
}

const CATEGORY_OPTIONS = [
  { value: 'All', label: 'All Categories' },
  ...CONTACT_CATEGORIES.map((cat) => ({ value: cat, label: cat })),
];

const SORT_OPTIONS = [
  { value: 'firstName:asc', label: 'Name (A–Z)' },
  { value: 'firstName:desc', label: 'Name (Z–A)' },
  { value: 'company:asc', label: 'Company (A–Z)' },
  { value: 'createdAt:desc', label: 'Newest First' },
  { value: 'updatedAt:desc', label: 'Recently Updated' },
];

const CONFIGURABLE_COLUMNS = [
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Phone' },
  { id: 'company', label: 'Company' },
  { id: 'category', label: 'Category' },
  { id: 'groups', label: 'Groups' },
  { id: 'favorite', label: 'Favorite' },
];

export function ContactsToolbar({
  searchInputRef,
  searchInput,
  onSearchChange,
  categoryFilter,
  onCategoryChange,
  groupFilter,
  onGroupFilterChange,
  tagFilter,
  onTagFilterChange,
  createdFrom,
  createdTo,
  onDateRangeChange,
  availableGroups,
  availableTags,
  sortValue,
  onSortChange,
  viewMode,
  onViewModeChange,
  visibleColumns,
  onToggleColumn,
  hasActiveFilters,
  onClearFilters,
  selectedCount,
  onClearSelection,
  onBulkExport,
  onBulkAssignGroup,
  onBulkDelete,
}: ContactsToolbarProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleSortValueChange = (val: string) => {
    const [field, order] = val.split(':') as [SortField, SortOrder];
    onSortChange(field, order);
  };

  const groupOptions = [
    { value: 'All', label: 'All Groups' },
    ...availableGroups.map((g) => ({ value: g._id, label: g.name })),
  ];

  const tagOptions = [
    { value: 'All', label: 'All Tags' },
    ...availableTags.map((t) => ({ value: t.name, label: `#${t.name}` })),
  ];

  const advancedCount =
    (groupFilter !== 'All' ? 1 : 0) +
    (tagFilter !== 'All' ? 1 : 0) +
    (createdFrom || createdTo ? 1 : 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-[380px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]"
            strokeWidth={1.75}
          />
          <input
            ref={searchInputRef}
            type="text"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name, email, phone, company, tags... (/)"
            aria-label="Search contacts"
            className="h-9 w-full rounded-[6px] border border-[#E4E4E7] bg-white pl-9 pr-8 text-[13.5px] text-[#18181B] placeholder:text-[#A1A1AA] transition-colors duration-150 hover:border-[#D4D4D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30 focus-visible:border-[#2563EB]"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[4px] p-1 text-[#A1A1AA] transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#18181B]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by category"
            value={categoryFilter}
            onValueChange={onCategoryChange}
            options={CATEGORY_OPTIONS}
            className="w-[144px]"
          />

          <Select
            aria-label="Sort contacts"
            value={sortValue}
            onValueChange={handleSortValueChange}
            options={SORT_OPTIONS}
            className="w-[158px]"
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowAdvanced((v) => !v)}
            className={cn(
              'h-9',
              (showAdvanced || advancedCount > 0) && 'border-[#2563EB] text-[#1D4ED8]'
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
            Filters{advancedCount > 0 ? ` (${advancedCount})` : ''}
          </Button>

          {/* Column Configurator */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button
                variant="secondary"
                size="sm"
                className="hidden md:inline-flex h-9"
                aria-label="Configure columns"
              >
                <Columns3 className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
                Columns
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={4}
                className="z-50 w-44 rounded-[8px] border border-[#E4E4E7] bg-white p-1.5 shadow-[0_6px_20px_rgba(24,24,27,0.08)]"
              >
                <div className="px-2 py-1 text-[11px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
                  Visible Columns
                </div>
                {CONFIGURABLE_COLUMNS.map((col) => {
                  const checked = visibleColumns.includes(col.id);
                  return (
                    <label
                      key={col.id}
                      className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2 py-1.5 text-[13px] text-[#18181B] hover:bg-[#F5F6F8]"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => onToggleColumn(col.id)}
                      />
                      <span>{col.label}</span>
                    </label>
                  );
                })}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          {/* View Mode Toggle */}
          <div className="inline-flex h-9 items-center rounded-[6px] border border-[#E4E4E7] bg-white p-0.5">
            <button
              type="button"
              aria-label="List view"
              onClick={() => onViewModeChange('list')}
              className={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-[4px] transition-colors',
                viewMode === 'list'
                  ? 'bg-[#F4F4F5] text-[#18181B]'
                  : 'text-[#71717A] hover:text-[#18181B]'
              )}
            >
              <List className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => onViewModeChange('grid')}
              className={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-[4px] transition-colors',
                viewMode === 'grid'
                  ? 'bg-[#F4F4F5] text-[#18181B]'
                  : 'text-[#71717A] hover:text-[#18181B]'
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="h-9 rounded-[6px] px-2.5 text-[13px] font-medium text-[#71717A] transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#18181B]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {showAdvanced && (
        <div className="grid gap-3 rounded-[8px] border border-[#E4E4E7] bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-[#71717A]">
              Group
            </label>
            <Select
              aria-label="Filter by group"
              value={groupFilter}
              onValueChange={onGroupFilterChange}
              options={groupOptions}
              className="w-full"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-[#71717A]">
              Tag
            </label>
            <Select
              aria-label="Filter by tag"
              value={tagFilter}
              onValueChange={onTagFilterChange}
              options={tagOptions}
              className="w-full"
            />
          </div>
          <div>
            <label
              htmlFor="filter-date-from"
              className="mb-1 block text-[11.5px] font-medium text-[#71717A]"
            >
              Added from
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={createdFrom}
              onChange={(e) => onDateRangeChange(e.target.value, createdTo)}
              className="h-9 w-full rounded-[6px] border border-[#E4E4E7] bg-white px-2.5 text-[13px] text-[#18181B]"
            />
          </div>
          <div>
            <label
              htmlFor="filter-date-to"
              className="mb-1 block text-[11.5px] font-medium text-[#71717A]"
            >
              Added to
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={createdTo}
              onChange={(e) => onDateRangeChange(createdFrom, e.target.value)}
              className="h-9 w-full rounded-[6px] border border-[#E4E4E7] bg-white px-2.5 text-[13px] text-[#18181B]"
            />
          </div>
        </div>
      )}

      {selectedCount > 0 && (
        <div
          role="region"
          aria-label="Bulk selection actions"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#E4E4E7] bg-white px-3.5 py-2"
        >
          <div className="flex items-center gap-3">
            <span className="text-[13px] font-medium text-[#18181B] tabular-nums">
              {selectedCount} contact{selectedCount === 1 ? '' : 's'} selected
            </span>
            <button
              type="button"
              onClick={onClearSelection}
              className="text-[12px] font-medium text-[#71717A] transition-colors duration-150 hover:text-[#18181B]"
            >
              Clear selection
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {availableGroups.length > 0 && (
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <Button variant="secondary" size="sm">
                    <FolderPlus className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
                    Assign group
                  </Button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={4}
                    className="z-50 min-w-[180px] rounded-[8px] border border-[#E4E4E7] bg-white p-1 shadow-[0_6px_20px_rgba(24,24,27,0.08)]"
                  >
                    {availableGroups.map((g) => (
                      <DropdownMenu.Item
                        key={g._id}
                        onSelect={() => onBulkAssignGroup(g._id)}
                        className="cursor-pointer rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none data-[highlighted]:bg-[#F5F6F8]"
                      >
                        {g.name}
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            )}

            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button variant="secondary" size="sm">
                  <Download className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.75} />
                  Export selected
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={4}
                  className="z-50 min-w-[140px] rounded-[8px] border border-[#E4E4E7] bg-white p-1 shadow-[0_6px_20px_rgba(24,24,27,0.08)]"
                >
                  <DropdownMenu.Item
                    onSelect={() => onBulkExport('csv')}
                    className="cursor-pointer rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none data-[highlighted]:bg-[#F5F6F8]"
                  >
                    Export CSV
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() => onBulkExport('xlsx')}
                    className="cursor-pointer rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none data-[highlighted]:bg-[#F5F6F8]"
                  >
                    Export Excel
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() => onBulkExport('vcf')}
                    className="cursor-pointer rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none data-[highlighted]:bg-[#F5F6F8]"
                  >
                    Export vCard
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>

            <Button
              variant="secondary"
              size="sm"
              onClick={onBulkDelete}
              className="border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2] hover:border-[#FCA5A5]"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              Delete selected
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
