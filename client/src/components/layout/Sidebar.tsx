import * as Dialog from '@radix-ui/react-dialog';
import {
  BarChart3,
  Bell,
  Clock,
  FolderKanban,
  History,
  Layers,
  LogOut,
  Search,
  Settings,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/format';
import {
  CONTACT_CATEGORIES,
  type DirectorySummary,
  type NavSection,
  type User,
} from '@/types/contact';

interface SidebarProps {
  user: User | null;
  activeNav: NavSection;
  activeCategoryFilter: string;
  summary: DirectorySummary;
  pendingRemindersCount: number;
  onSelectNav: (nav: NavSection) => void;
  onSelectCategory: (category: string) => void;
  onOpenCommandPalette: () => void;
  onLogout: () => void;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}

function ContactXLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="24" height="24" rx="6" fill="#18181B" />
        <path
          d="M7.5 8.5L11.2 12L7.5 15.5"
          stroke="#FFFFFF"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16.5 8.5L12.8 12L16.5 15.5"
          stroke="#2563EB"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#18181B]">
        ContactX
      </span>
    </div>
  );
}

interface NavContentProps {
  user: User | null;
  activeNav: NavSection;
  activeCategoryFilter: string;
  summary: DirectorySummary;
  pendingRemindersCount: number;
  onSelectNav: (nav: NavSection) => void;
  onSelectCategory: (category: string) => void;
  onOpenCommandPalette: () => void;
  onLogout: () => void;
  onCloseMobile?: () => void;
}

function NavContent({
  user,
  activeNav,
  activeCategoryFilter,
  summary,
  pendingRemindersCount,
  onSelectNav,
  onSelectCategory,
  onOpenCommandPalette,
  onLogout,
  onCloseMobile,
}: NavContentProps) {
  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: typeof Users;
    count?: number;
  }> = [
    {
      id: 'all',
      label: 'All Contacts',
      icon: Users,
      count: summary.allCount,
    },
    {
      id: 'favorites',
      label: 'Favorites',
      icon: Star,
      count: summary.favoritesCount,
    },
    {
      id: 'categories',
      label: 'Categories',
      icon: Layers,
    },
    {
      id: 'groups',
      label: 'Groups & Tags',
      icon: FolderKanban,
    },
    {
      id: 'recent',
      label: 'Recently Added',
      icon: Clock,
      count: summary.recentCount,
    },
    {
      id: 'recently-viewed',
      label: 'Recently Viewed',
      icon: History,
    },
    {
      id: 'reminders',
      label: 'Reminders',
      icon: Bell,
      count: pendingRemindersCount > 0 ? pendingRemindersCount : undefined,
    },
    {
      id: 'dashboard',
      label: 'Overview',
      icon: BarChart3,
    },
    {
      id: 'trash',
      label: 'Trash',
      icon: Trash2,
      count: summary.trashCount > 0 ? summary.trashCount : undefined,
    },
  ];

  const handleNavClick = (id: NavSection) => {
    onSelectNav(id);
    onCloseMobile?.();
  };

  const handleCategoryClick = (cat: string) => {
    onSelectCategory(cat);
    onCloseMobile?.();
  };

  return (
    <div className="flex h-full flex-col bg-[#F5F6F8] text-[#18181B]">
      <div className="flex h-14 items-center justify-between px-4">
        <ContactXLogo />
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-[6px] p-1.5 text-[#71717A] transition-colors duration-150 hover:bg-[#EAECEF] hover:text-[#18181B] lg:hidden"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Command Palette Trigger */}
      <div className="px-3 pb-2">
        <button
          type="button"
          onClick={() => {
            onOpenCommandPalette();
            onCloseMobile?.();
          }}
          className="flex h-8 w-full items-center justify-between rounded-[6px] border border-[#E4E4E7] bg-white px-2.5 text-[12.5px] text-[#71717A] transition-colors duration-150 hover:border-[#D4D4D8] hover:text-[#18181B]"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.75} />
            Quick jump...
          </span>
          <kbd className="rounded-[4px] border border-[#E4E4E7] bg-[#F9FAFB] px-1.5 py-0.5 text-[10.5px] text-[#71717A]">
            Ctrl K
          </kbd>
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-1">
        <div className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={cn(
                  'flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-[13.5px] transition-colors duration-150',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/35',
                  isActive
                    ? 'bg-[#EAECEF] font-medium text-[#18181B]'
                    : 'font-normal text-[#52525B] hover:bg-[#ECEEF2]/80 hover:text-[#18181B]'
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive ? 'text-[#18181B]' : 'text-[#71717A]'
                    )}
                    strokeWidth={1.65}
                  />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={cn(
                      'text-[12px] tabular-nums',
                      isActive ? 'text-[#52525B]' : 'text-[#A1A1AA]'
                    )}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeNav === 'categories' && (
          <div className="mt-4 border-t border-[#E4E4E7] pt-3">
            <div className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-[0.04em] text-[#71717A]">
              By Segment
            </div>
            <div className="space-y-0.5">
              {CONTACT_CATEGORIES.map((category) => {
                const isSelected = activeCategoryFilter === category;
                const count = summary.categoryCounts[category] ?? 0;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => handleCategoryClick(category)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-[13px] transition-colors duration-150',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/35',
                      isSelected
                        ? 'bg-[#EAECEF] font-medium text-[#18181B]'
                        : 'text-[#52525B] hover:bg-[#ECEEF2]/70 hover:text-[#18181B]'
                    )}
                  >
                    <span>{category}</span>
                    <span className="text-[12px] tabular-nums text-[#A1A1AA]">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      <div className="border-t border-[#E4E4E7] p-3 space-y-1">
        <button
          type="button"
          onClick={() => handleNavClick('settings')}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-[13.5px] transition-colors duration-150',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/35',
            activeNav === 'settings'
              ? 'bg-[#EAECEF] font-medium text-[#18181B]'
              : 'font-normal text-[#52525B] hover:bg-[#ECEEF2]/80 hover:text-[#18181B]'
          )}
        >
          <Settings
            className={cn(
              'h-4 w-4 shrink-0',
              activeNav === 'settings' ? 'text-[#18181B]' : 'text-[#71717A]'
            )}
            strokeWidth={1.65}
          />
          <span>Settings</span>
        </button>

        {user && (
          <div className="flex items-center justify-between gap-2 rounded-[6px] px-2.5 py-1.5">
            <div className="min-w-0">
              <div className="truncate text-[12.5px] font-medium text-[#18181B]">
                {user.name}
              </div>
              <div className="truncate text-[11px] text-[#71717A]">
                {user.email}
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-[6px] p-1.5 text-[#71717A] transition-colors hover:bg-[#EAECEF] hover:text-[#18181B]"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function Sidebar({
  user,
  activeNav,
  activeCategoryFilter,
  summary,
  pendingRemindersCount,
  onSelectNav,
  onSelectCategory,
  onOpenCommandPalette,
  onLogout,
  mobileOpen,
  onMobileOpenChange,
}: SidebarProps) {
  return (
    <>
      <aside className="hidden w-[224px] shrink-0 border-r border-[#E4E4E7] bg-[#F5F6F8] lg:block">
        <div className="sticky top-0 h-screen">
          <NavContent
            user={user}
            activeNav={activeNav}
            activeCategoryFilter={activeCategoryFilter}
            summary={summary}
            pendingRemindersCount={pendingRemindersCount}
            onSelectNav={onSelectNav}
            onSelectCategory={onSelectCategory}
            onOpenCommandPalette={onOpenCommandPalette}
            onLogout={onLogout}
          />
        </div>
      </aside>

      <Dialog.Root open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="cx-overlay fixed inset-0 z-40 bg-[#18181B]/25 lg:hidden" />
          <Dialog.Content
            aria-label="Navigation sidebar"
            className="cx-drawer-left fixed inset-y-0 left-0 z-50 w-[248px] border-r border-[#E4E4E7] bg-[#F5F6F8] focus:outline-none lg:hidden"
          >
            <Dialog.Title className="sr-only">ContactX Navigation</Dialog.Title>
            <NavContent
              user={user}
              activeNav={activeNav}
              activeCategoryFilter={activeCategoryFilter}
              summary={summary}
              pendingRemindersCount={pendingRemindersCount}
              onSelectNav={onSelectNav}
              onSelectCategory={onSelectCategory}
              onOpenCommandPalette={onOpenCommandPalette}
              onLogout={onLogout}
              onCloseMobile={() => onMobileOpenChange(false)}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

export { ContactXLogo };
