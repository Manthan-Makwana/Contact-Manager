import { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  BarChart3,
  Bell,
  Clock,
  FolderKanban,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { fetchContacts } from '@/lib/api';
import { cn } from '@/lib/format';
import type { Contact, NavSection } from '@/types/contact';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (nav: NavSection) => void;
  onOpenAddContact: () => void;
  onOpenImport: () => void;
  onSelectContact: (contact: Contact) => void;
}

type CommandEntry =
  | { kind: 'contact'; id: string; contact: Contact }
  | {
      kind: 'action';
      id: string;
      label: string;
      hint: string;
      icon: typeof Users;
      run: () => void;
    };

export function CommandPalette({
  open,
  onOpenChange,
  onNavigate,
  onOpenAddContact,
  onOpenImport,
  onSelectContact,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 180);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }

    let cancelled = false;
    setSearching(true);
    fetchContacts({
      search: debouncedQuery.trim() || undefined,
      limit: 6,
      sortBy: 'firstName',
      sortOrder: 'asc',
    })
      .then((res) => {
        if (!cancelled) {
          setContacts(res.data);
          setActiveIndex(0);
        }
      })
      .catch(() => {
        if (!cancelled) setContacts([]);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, debouncedQuery]);

  const actions = useMemo<CommandEntry[]>(() => {
    const base: CommandEntry[] = [
      {
        kind: 'action',
        id: 'add-contact',
        label: 'Add Contact',
        hint: 'Shortcut: N',
        icon: Plus,
        run: onOpenAddContact,
      },
      {
        kind: 'action',
        id: 'import-contacts',
        label: 'Import Contacts (CSV, Excel, vCard)',
        hint: 'Wizard',
        icon: Upload,
        run: onOpenImport,
      },
      {
        kind: 'action',
        id: 'nav-dashboard',
        label: 'Overview Dashboard',
        hint: 'Analytics',
        icon: BarChart3,
        run: () => onNavigate('dashboard'),
      },
      {
        kind: 'action',
        id: 'nav-all',
        label: 'All Contacts',
        hint: 'Directory',
        icon: Users,
        run: () => onNavigate('all'),
      },
      {
        kind: 'action',
        id: 'nav-favorites',
        label: 'Favorites',
        hint: 'View',
        icon: Star,
        run: () => onNavigate('favorites'),
      },
      {
        kind: 'action',
        id: 'nav-groups',
        label: 'Groups & Tags',
        hint: 'Organize',
        icon: FolderKanban,
        run: () => onNavigate('groups'),
      },
      {
        kind: 'action',
        id: 'nav-reminders',
        label: 'Reminders & Follow-Ups',
        hint: 'Schedule',
        icon: Bell,
        run: () => onNavigate('reminders'),
      },
      {
        kind: 'action',
        id: 'nav-recently-viewed',
        label: 'Recently Viewed Contacts',
        hint: 'History',
        icon: Clock,
        run: () => onNavigate('recently-viewed'),
      },
      {
        kind: 'action',
        id: 'nav-trash',
        label: 'Trash & Recovery',
        hint: '30-day retention',
        icon: Trash2,
        run: () => onNavigate('trash'),
      },
      {
        kind: 'action',
        id: 'nav-settings',
        label: 'Settings & Preferences',
        hint: 'Account',
        icon: Settings,
        run: () => onNavigate('settings'),
      },
    ];

    const q = query.trim().toLowerCase();
    const filteredActions = q
      ? base.filter((a) => a.kind === 'action' && a.label.toLowerCase().includes(q))
      : base.slice(0, 6);

    const contactEntries: CommandEntry[] = contacts.map((c) => ({
      kind: 'contact',
      id: c._id,
      contact: c,
    }));

    return [...contactEntries, ...filteredActions];
  }, [contacts, query, onOpenAddContact, onOpenImport, onNavigate]);

  const executeEntry = (entry: CommandEntry) => {
    onOpenChange(false);
    if (entry.kind === 'contact') {
      onSelectContact(entry.contact);
    } else {
      entry.run();
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="cx-overlay fixed inset-0 z-50 bg-[#18181B]/25" />
        <Dialog.Content
          aria-describedby={undefined}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((prev) =>
                actions.length === 0 ? 0 : (prev + 1) % actions.length
              );
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((prev) =>
                actions.length === 0
                  ? 0
                  : (prev - 1 + actions.length) % actions.length
              );
            } else if (e.key === 'Enter' && actions[activeIndex]) {
              e.preventDefault();
              executeEntry(actions[activeIndex]);
            }
          }}
          className="cx-modal fixed left-1/2 top-[18%] z-50 w-[calc(100vw-32px)] max-w-[540px] -translate-x-1/2 overflow-hidden rounded-[8px] border border-[#E4E4E7] bg-white shadow-[0_16px_40px_rgba(24,24,27,0.14)] focus:outline-none"
        >
          <Dialog.Title className="sr-only">Command Palette</Dialog.Title>
          <div className="flex items-center gap-2.5 border-b border-[#E4E4E7] px-4 py-3">
            <Search className="h-4 w-4 text-[#A1A1AA]" strokeWidth={1.75} />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search contacts or jump to a view..."
              aria-label="Command palette search"
              className="flex-1 bg-transparent text-[14px] text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none"
            />
            <kbd className="rounded-[4px] border border-[#E4E4E7] bg-[#F9FAFB] px-1.5 py-0.5 text-[11px] text-[#71717A]">
              ESC
            </kbd>
          </div>

          <div className="max-h-[360px] overflow-y-auto p-1.5">
            {searching && contacts.length === 0 && (
              <div className="px-3 py-4 text-center text-[13px] text-[#71717A]">
                Searching directory...
              </div>
            )}

            {actions.length === 0 && !searching && (
              <div className="px-3 py-6 text-center text-[13px] text-[#71717A]">
                No matching contacts or commands.
              </div>
            )}

            {actions.map((entry, idx) => {
              const isSelected = idx === activeIndex;
              if (entry.kind === 'contact') {
                const c = entry.contact;
                return (
                  <button
                    key={`c-${entry.id}`}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => executeEntry(entry)}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-[6px] px-3 py-2 text-left transition-colors duration-100',
                      isSelected ? 'bg-[#F5F6F8]' : 'hover:bg-[#F5F6F8]'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        firstName={c.firstName}
                        lastName={c.lastName}
                        avatarUrl={c.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-medium text-[#18181B]">
                          {c.firstName} {c.lastName}
                        </div>
                        <div className="truncate text-[12px] text-[#71717A]">
                          {[c.company, c.email].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11.5px] text-[#A1A1AA]">
                      Contact
                    </span>
                  </button>
                );
              }

              const Icon = entry.icon;
              return (
                <button
                  key={`a-${entry.id}`}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => executeEntry(entry)}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-[6px] px-3 py-2 text-left transition-colors duration-100',
                    isSelected ? 'bg-[#F5F6F8]' : 'hover:bg-[#F5F6F8]'
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className="h-4 w-4 text-[#71717A]"
                      strokeWidth={1.65}
                    />
                    <span className="text-[13.5px] text-[#18181B]">
                      {entry.label}
                    </span>
                  </div>
                  <span className="text-[11.5px] text-[#A1A1AA]">
                    {entry.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
