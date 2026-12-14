import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Bell,
  ChevronRight,
  Download,
  Menu,
  Plus,
  Upload,
} from 'lucide-react';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from '@/components/auth/AuthPages';
import { ContactDetailDrawer } from '@/components/contacts/ContactDetailDrawer';
import { ContactFormDrawer } from '@/components/contacts/ContactFormDrawer';
import { ContactsTable } from '@/components/contacts/ContactsTable';
import { ContactsToolbar } from '@/components/contacts/ContactsToolbar';
import { DuplicateCompareModal } from '@/components/contacts/DuplicateCompareModal';
import { ImportWizardDialog } from '@/components/contacts/ImportWizardDialog';
import { QrShareDialog } from '@/components/contacts/QrShareDialog';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { GroupsView } from '@/components/groups/GroupsView';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { ContactXLogo, Sidebar } from '@/components/layout/Sidebar';
import {
  ReminderFormDialog,
  RemindersView,
} from '@/components/reminders/RemindersView';
import { SettingsView } from '@/components/settings/SettingsView';
import { TrashView } from '@/components/trash/TrashView';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ToastProvider, useToast } from '@/components/ui/Toast';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  bulkAssignGroup,
  bulkDeleteContacts,
  createContact,
  deleteContact,
  downloadContactVCard,
  exportContactsFile,
  fetchContactDetail,
  fetchContacts,
  fetchGroups,
  fetchReminders,
  fetchTags,
  getApiErrorMessage,
  mergeContacts,
  removeContactAvatar,
  restoreContact,
  seedContacts,
  updateContact,
  updateReminder,
  uploadContactAvatar,
} from '@/lib/api';
import { cn, formatDateTime } from '@/lib/format';
import {
  CONTACT_CATEGORIES,
  type Contact,
  type ContactActivity,
  type ContactFormValues,
  type ContactGroup,
  type DirectorySummary,
  type NavSection,
  type PaginationMeta,
  type Reminder,
  type SortField,
  type SortOrder,
} from '@/types/contact';

const EMPTY_SUMMARY: DirectorySummary = {
  allCount: 0,
  favoritesCount: 0,
  recentCount: 0,
  trashCount: 0,
  categoryCounts: {
    Client: 0,
    Partner: 0,
    Vendor: 0,
    Team: 0,
    Lead: 0,
    Other: 0,
  },
};

const NAV_PATH_MAP: Record<NavSection, string> = {
  dashboard: '/dashboard',
  all: '/contacts',
  favorites: '/favorites',
  categories: '/categories',
  groups: '/groups',
  recent: '/recent',
  'recently-viewed': '/recently-viewed',
  reminders: '/reminders',
  trash: '/trash',
  settings: '/settings',
};

function pathToNav(pathname: string): NavSection {
  const entry = (Object.entries(NAV_PATH_MAP) as Array<[NavSection, string]>).find(
    ([, path]) => pathname === path || pathname.startsWith(`${path}/`)
  );
  return entry ? entry[0] : 'all';
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F9FAFB] text-[13.5px] text-[#71717A]">
        Loading ContactX...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F9FAFB] text-[13.5px] text-[#71717A]">
        Loading ContactX...
      </div>
    );
  }
  if (user) {
    return <Navigate to="/contacts" replace />;
  }
  return <>{children}</>;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function ContactXWorkspace() {
  const { user, logout, savePreferences } = useAuth();
  const { notify } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const activeNav = pathToNav(location.pathname);
  const prefs = user?.preferences;
  const timezone = prefs?.timezone;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  // Query state
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 250);
  const [categoryFilter, setCategoryFilter] = useState<string>(
    prefs?.savedFilters?.category || 'All'
  );
  const [groupFilter, setGroupFilter] = useState<string>('All');
  const [tagFilter, setTagFilter] = useState<string>('All');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [sortBy, setSortBy] = useState<SortField>(
    (prefs?.savedFilters?.sortBy as SortField) || 'firstName'
  );
  const [sortOrder, setSortOrder] = useState<SortOrder>(
    (prefs?.savedFilters?.sortOrder as SortOrder) || 'asc'
  );
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(prefs?.defaultPageSize || 10);

  // Directory Data
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [summary, setSummary] = useState<DirectorySummary>(EMPTY_SUMMARY);
  const [pagination, setPagination] = useState<PaginationMeta>({
    total: 0,
    page: 1,
    limit: prefs?.defaultPageSize || 10,
    totalPages: 1,
  });
  const [groups, setGroups] = useState<ContactGroup[]>([]);
  const [tags, setTags] = useState<Array<{ name: string; count: number }>>([]);
  const [pendingReminders, setPendingReminders] = useState<Reminder[]>([]);
  const [pendingRemindersCount, setPendingRemindersCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Selection, Drawers & Modals
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [detailContact, setDetailContact] = useState<Contact | null>(null);
  const [detailActivities, setDetailActivities] = useState<ContactActivity[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [qrContact, setQrContact] = useState<Contact | null>(null);
  const [reminderModalContact, setReminderModalContact] = useState<Contact | null>(
    null
  );
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [mergePair, setMergePair] = useState<{
    primary: Contact;
    secondary: Contact;
  } | null>(null);

  // Destructive confirmation
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const selectedIdList = useMemo(
    () => Object.keys(selectedIds).filter((id) => selectedIds[id]),
    [selectedIds]
  );

  const visibleColumns = prefs?.tableColumns ?? [
    'name',
    'email',
    'phone',
    'company',
    'category',
    'groups',
    'favorite',
  ];
  const viewMode = prefs?.viewMode ?? 'list';

  useEffect(() => {
    if (prefs?.defaultPageSize) {
      setLimit(prefs.defaultPageSize);
    }
  }, [prefs?.defaultPageSize]);

  const loadAuxData = useCallback(async () => {
    try {
      const [grpRes, tagRes, remRes] = await Promise.all([
        fetchGroups(),
        fetchTags(),
        fetchReminders('pending'),
      ]);
      setGroups(grpRes);
      setTags(tagRes);
      setPendingReminders(remRes.data.slice(0, 6));
      setPendingRemindersCount(remRes.counts.pending);
    } catch {
      // Non-blocking aux load
    }
  }, []);

  const isDirectoryView =
    activeNav === 'all' ||
    activeNav === 'favorites' ||
    activeNav === 'categories' ||
    activeNav === 'recent' ||
    activeNav === 'recently-viewed';

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetchContacts({
        search: debouncedSearch.trim() || undefined,
        category: categoryFilter !== 'All' ? categoryFilter : undefined,
        groupId: groupFilter !== 'All' ? groupFilter : undefined,
        tag: tagFilter !== 'All' ? tagFilter : undefined,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
        favorite: activeNav === 'favorites' ? true : undefined,
        recent: activeNav === 'recent' ? true : undefined,
        recentlyViewed: activeNav === 'recently-viewed' ? true : undefined,
        sortBy,
        sortOrder,
        page,
        limit,
      });
      setContacts(response.data);
      setPagination(response.pagination);
      setSummary(response.summary);
    } catch (err) {
      setLoadError(getApiErrorMessage(err, 'Failed to load contacts.'));
    } finally {
      setLoading(false);
    }
  }, [
    activeNav,
    debouncedSearch,
    categoryFilter,
    groupFilter,
    tagFilter,
    createdFrom,
    createdTo,
    sortBy,
    sortOrder,
    page,
    limit,
  ]);

  useEffect(() => {
    loadAuxData();
  }, [loadAuxData]);

  useEffect(() => {
    if (isDirectoryView) {
      loadDirectory();
    }
  }, [isDirectoryView, loadDirectory]);

  // Global keyboard shortcuts (Ctrl+K, /, N)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingContact(null);
        setFormOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectNav = (nav: NavSection) => {
    navigate(NAV_PATH_MAP[nav]);
    setPage(1);
    setSelectedIds({});
    if (nav === 'recent') {
      setSortBy('createdAt');
      setSortOrder('desc');
    } else if (sortBy === 'createdAt' && nav !== 'all') {
      setSortBy('firstName');
      setSortOrder('asc');
    }
    if (nav !== 'categories' && nav !== 'all' && categoryFilter !== 'All') {
      setCategoryFilter('All');
    }
  };

  const handleSelectCategory = (category: string) => {
    navigate('/categories');
    setCategoryFilter(category);
    setPage(1);
    setSelectedIds({});
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setCategoryFilter('All');
    setGroupFilter('All');
    setTagFilter('All');
    setCreatedFrom('');
    setCreatedTo('');
    setSortBy(activeNav === 'recent' ? 'createdAt' : 'firstName');
    setSortOrder(activeNav === 'recent' ? 'desc' : 'asc');
    setPage(1);
    savePreferences({
      savedFilters: { sortBy: 'firstName', sortOrder: 'asc', category: 'All' },
    }).catch(() => {});
  };

  const hasActiveFilters = Boolean(
    debouncedSearch.trim() ||
      categoryFilter !== 'All' ||
      groupFilter !== 'All' ||
      tagFilter !== 'All' ||
      createdFrom ||
      createdTo
  );

  const handleToggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = { ...prev };
      if (checked) next[id] = true;
      else delete next[id];
      return next;
    });
  };

  const handleToggleSelectAll = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = { ...prev };
      for (const contact of contacts) {
        if (checked) next[contact._id] = true;
        else delete next[contact._id];
      }
      return next;
    });
  };

  const openContactById = async (id: string, trackView = true) => {
    try {
      const res = await fetchContactDetail(id, trackView);
      setDetailContact(res.data);
      setDetailActivities(res.activities);
      setDetailOpen(true);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to load contact details.'), 'error');
    }
  };

  const handleSelectContact = (contact: Contact) => {
    setDetailContact(contact);
    setDetailOpen(true);
    openContactById(contact._id, true);
  };

  const handleOpenAdd = () => {
    setEditingContact(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (contact: Contact) => {
    setEditingContact(contact);
    setFormOpen(true);
  };

  const handleSubmitContact = async (
    values: ContactFormValues,
    contactId?: string
  ) => {
    if (contactId) {
      const updated = await updateContact(contactId, values);
      if (detailContact?._id === contactId) {
        setDetailContact(updated);
        openContactById(contactId, false);
      }
      notify(`Updated ${updated.firstName} ${updated.lastName}.`);
    } else {
      const created = await createContact(values);
      notify(`Added ${created.firstName} ${created.lastName}.`);
    }
    await Promise.all([loadDirectory(), loadAuxData()]);
  };

  const handleToggleFavorite = async (contact: Contact) => {
    const nextFavorite = !contact.isFavorite;
    setContacts((prev) =>
      prev.map((c) =>
        c._id === contact._id ? { ...c, isFavorite: nextFavorite } : c
      )
    );
    if (detailContact?._id === contact._id) {
      setDetailContact({ ...detailContact, isFavorite: nextFavorite });
    }

    try {
      const updated = await updateContact(contact._id, {
        isFavorite: nextFavorite,
      });
      if (detailContact?._id === contact._id) {
        setDetailContact(updated);
        openContactById(contact._id, false);
      }
      notify(
        nextFavorite
          ? `${contact.firstName} ${contact.lastName} added to favorites.`
          : `${contact.firstName} ${contact.lastName} removed from favorites.`
      );
      await loadDirectory();
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to update favorite status.'), 'error');
      await loadDirectory();
    }
  };

  const handleConfirmDeleteSingle = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const target = deleteTarget;
    try {
      await deleteContact(target._id, false);
      if (detailContact?._id === target._id) {
        setDetailOpen(false);
        setDetailContact(null);
      }
      setSelectedIds((prev) => {
        const next = { ...prev };
        delete next[target._id];
        return next;
      });
      setDeleteTarget(null);
      notify(`Moved ${target.firstName} ${target.lastName} to Trash.`, 'success', {
        label: 'Undo',
        onClick: async () => {
          await restoreContact(target._id);
          notify(`Restored ${target.firstName} ${target.lastName}.`);
          await Promise.all([loadDirectory(), loadAuxData()]);
        },
      });
      await Promise.all([loadDirectory(), loadAuxData()]);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to delete contact.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedIdList.length === 0) return;
    setDeleting(true);
    const idsToDelete = [...selectedIdList];
    try {
      const result = await bulkDeleteContacts(idsToDelete, false);
      if (detailContact && selectedIds[detailContact._id]) {
        setDetailOpen(false);
        setDetailContact(null);
      }
      setSelectedIds({});
      setBulkDeleteOpen(false);
      notify(result.message);
      await Promise.all([loadDirectory(), loadAuxData()]);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to delete contacts.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkAssignGroup = async (groupId: string) => {
    if (selectedIdList.length === 0) return;
    try {
      const res = await bulkAssignGroup({
        contactIds: selectedIdList,
        groupId,
        action: 'add',
      });
      notify(res.message);
      await Promise.all([loadDirectory(), loadAuxData()]);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to assign group.'), 'error');
    }
  };

  const handleExport = async (
    format: 'csv' | 'xlsx' | 'vcf' = 'csv',
    ids?: string[]
  ) => {
    setExporting(true);
    try {
      const blob = await exportContactsFile({
        format,
        search: debouncedSearch.trim() || undefined,
        category: categoryFilter !== 'All' ? categoryFilter : undefined,
        favorite: activeNav === 'favorites' ? true : undefined,
        recent: activeNav === 'recent' ? true : undefined,
        sortBy,
        sortOrder,
        ids,
      });
      triggerBlobDownload(
        blob,
        `contactx-export-${new Date().toISOString().slice(0, 10)}.${format}`
      );
      notify(
        ids && ids.length > 0
          ? `Exported ${ids.length} contact(s) as ${format.toUpperCase()}.`
          : `Exported contacts as ${format.toUpperCase()}.`
      );
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to export contacts.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadVCard = async (contact: Contact) => {
    try {
      const blob = await downloadContactVCard(contact._id);
      const slug = `${contact.firstName}-${contact.lastName}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      triggerBlobDownload(blob, `${slug || 'contact'}.vcf`);
      notify('vCard downloaded.');
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to download vCard.'), 'error');
    }
  };

  const handleCopy = async (value: string, label = 'Email address') => {
    try {
      await navigator.clipboard.writeText(value);
      notify(`${label} copied to clipboard.`);
    } catch {
      notify('Unable to copy to clipboard.', 'error');
    }
  };

  const handleSeedSample = async (force = false) => {
    try {
      const res = await seedContacts(force);
      notify(res.message);
      navigate('/contacts');
      setCategoryFilter('All');
      setGroupFilter('All');
      setTagFilter('All');
      setSearchInput('');
      setPage(1);
      await Promise.all([loadDirectory(), loadAuxData()]);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to load sample contacts.'), 'error');
    }
  };

  const handleToggleColumn = async (colId: string) => {
    const next = visibleColumns.includes(colId)
      ? visibleColumns.filter((c) => c !== colId)
      : [...visibleColumns, colId];
    if (next.length === 0) return;
    try {
      await savePreferences({ tableColumns: next });
    } catch {
      // ignore
    }
  };

  const handleViewModeChange = async (mode: 'list' | 'grid') => {
    try {
      await savePreferences({ viewMode: mode });
    } catch {
      // ignore
    }
  };

  const handleUploadAvatar = async (contactId: string, file: File) => {
    try {
      const updated = await uploadContactAvatar(contactId, file);
      setDetailContact(updated);
      notify('Profile photo updated.');
      await loadDirectory();
      openContactById(contactId, false);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to upload photo.'), 'error');
    }
  };

  const handleRemoveAvatar = async (contactId: string) => {
    try {
      const updated = await removeContactAvatar(contactId);
      setDetailContact(updated);
      notify('Profile photo removed.');
      await loadDirectory();
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to remove photo.'), 'error');
    }
  };

  const pageMeta = useMemo(() => {
    switch (activeNav) {
      case 'dashboard':
        return {
          breadcrumbRoot: 'Workspace',
          breadcrumbCurrent: 'Overview',
          title: 'Overview',
          count: null,
        };
      case 'favorites':
        return {
          breadcrumbRoot: 'Contacts',
          breadcrumbCurrent: 'Favorites',
          title: 'Favorites',
          count: pagination.total,
        };
      case 'categories':
        return {
          breadcrumbRoot: 'Contacts',
          breadcrumbCurrent:
            categoryFilter === 'All' ? 'Categories' : categoryFilter,
          title:
            categoryFilter === 'All'
              ? 'Categories'
              : `${categoryFilter} Contacts`,
          count: pagination.total,
        };
      case 'groups':
        return {
          breadcrumbRoot: 'Contacts',
          breadcrumbCurrent: 'Groups & Tags',
          title: 'Groups & Tags',
          count: null,
        };
      case 'recent':
        return {
          breadcrumbRoot: 'Contacts',
          breadcrumbCurrent: 'Recently Added',
          title: 'Recently Added',
          count: pagination.total,
        };
      case 'recently-viewed':
        return {
          breadcrumbRoot: 'Contacts',
          breadcrumbCurrent: 'Recently Viewed',
          title: 'Recently Viewed',
          count: pagination.total,
        };
      case 'reminders':
        return {
          breadcrumbRoot: 'Workspace',
          breadcrumbCurrent: 'Reminders',
          title: 'Reminders & Follow-Ups',
          count: pendingRemindersCount,
        };
      case 'trash':
        return {
          breadcrumbRoot: 'Directory',
          breadcrumbCurrent: 'Trash',
          title: 'Trash',
          count: summary.trashCount,
        };
      case 'settings':
        return {
          breadcrumbRoot: 'Workspace',
          breadcrumbCurrent: 'Settings',
          title: 'Settings',
          count: null,
        };
      case 'all':
      default:
        return {
          breadcrumbRoot: 'Directory',
          breadcrumbCurrent: 'Contacts',
          title: 'Contacts',
          count: pagination.total,
        };
    }
  }, [
    activeNav,
    categoryFilter,
    pagination.total,
    pendingRemindersCount,
    summary.trashCount,
  ]);

  return (
    <div className="flex min-h-screen bg-[#F9FAFB] text-[#18181B]">
      <Sidebar
        user={user}
        activeNav={activeNav}
        activeCategoryFilter={categoryFilter}
        summary={summary}
        pendingRemindersCount={pendingRemindersCount}
        onSelectNav={handleSelectNav}
        onSelectCategory={handleSelectCategory}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onLogout={logout}
        mobileOpen={mobileMenuOpen}
        onMobileOpenChange={setMobileMenuOpen}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Tablet & Mobile Top Navigation */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#E4E4E7] bg-white px-4 lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#52525B] transition-colors duration-150 hover:bg-[#F5F6F8] hover:text-[#18181B]"
            >
              <Menu className="h-4.5 w-4.5" strokeWidth={1.75} />
            </button>
            <ContactXLogo />
          </div>

          <Button variant="primary" size="sm" onClick={handleOpenAdd}>
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            Add Contact
          </Button>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-8 sm:py-7">
          {/* Breadcrumb + Notification Center */}
          <div className="flex items-center justify-between gap-4">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-[12px] text-[#71717A]"
            >
              <button
                type="button"
                onClick={() => handleSelectNav('all')}
                className="transition-colors duration-150 hover:text-[#18181B]"
              >
                {pageMeta.breadcrumbRoot}
              </button>
              <ChevronRight className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.75} />
              <span className="font-medium text-[#18181B]">
                {pageMeta.breadcrumbCurrent}
              </span>
            </nav>

            {/* In-App Notification Center */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label="Notification center"
                  className="relative inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E4E4E7] bg-white px-2.5 text-[12.5px] text-[#52525B] transition-colors hover:bg-[#F5F6F8] hover:text-[#18181B]"
                >
                  <Bell className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span className="hidden sm:inline">Notifications</span>
                  {pendingRemindersCount > 0 && (
                    <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10.5px] font-medium text-white tabular-nums">
                      {pendingRemindersCount}
                    </span>
                  )}
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 w-[320px] rounded-[8px] border border-[#E4E4E7] bg-white p-2 shadow-[0_10px_28px_rgba(24,24,27,0.1)]"
                >
                  <div className="flex items-center justify-between border-b border-[#E4E4E7] px-2 pb-2">
                    <span className="text-[12.5px] font-semibold text-[#18181B]">
                      Upcoming & Overdue
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectNav('reminders')}
                      className="text-[12px] font-medium text-[#2563EB] hover:underline"
                    >
                      Open all
                    </button>
                  </div>
                  {pendingReminders.length === 0 ? (
                    <div className="px-2 py-5 text-center text-[12.5px] text-[#71717A]">
                      You are caught up on all reminders.
                    </div>
                  ) : (
                    <div className="mt-1 divide-y divide-[#E4E4E7]">
                      {pendingReminders.map((rem) => {
                        const overdue = new Date(rem.dueAt).getTime() < Date.now();
                        return (
                          <div
                            key={rem._id}
                            className="flex items-start justify-between gap-2 px-2 py-2 text-[12.5px]"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium text-[#18181B]">
                                {rem.title}
                              </div>
                              <div
                                className={cn(
                                  'text-[11.5px] tabular-nums',
                                  overdue ? 'text-[#DC2626]' : 'text-[#71717A]'
                                )}
                              >
                                {formatDateTime(rem.dueAt, timezone)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await updateReminder(rem._id, { completed: true });
                                notify('Reminder marked complete.');
                                loadAuxData();
                              }}
                              className="shrink-0 rounded-[4px] border border-[#E4E4E7] px-2 py-0.5 text-[11px] font-medium text-[#18181B] hover:bg-[#F5F6F8]"
                            >
                              Done
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>

          {/* Page Header */}
          <div className="mt-2.5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-[26px] font-semibold leading-[32px] tracking-[-0.02em] text-[#18181B]">
                {pageMeta.title}
              </h1>
              {pageMeta.count !== null && (
                <span className="inline-flex items-center rounded-[6px] border border-[#E4E4E7] bg-white px-2 py-0.5 text-[12.5px] font-medium text-[#71717A] tabular-nums">
                  {pageMeta.count}
                </span>
              )}
            </div>

            {isDirectoryView && (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" onClick={() => setImportOpen(true)}>
                  <Upload className="h-4 w-4 text-[#71717A]" strokeWidth={1.65} />
                  Import
                </Button>

                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <Button
                      variant="secondary"
                      disabled={exporting || pagination.total === 0}
                    >
                      <Download className="h-4 w-4 text-[#71717A]" strokeWidth={1.65} />
                      {exporting ? 'Exporting...' : 'Export'}
                    </Button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content
                      align="end"
                      sideOffset={4}
                      className="z-50 min-w-[150px] rounded-[8px] border border-[#E4E4E7] bg-white p-1 shadow-[0_6px_20px_rgba(24,24,27,0.08)]"
                    >
                      <DropdownMenu.Item
                        onSelect={() => handleExport('csv')}
                        className="cursor-pointer rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none data-[highlighted]:bg-[#F5F6F8]"
                      >
                        Export as CSV
                      </DropdownMenu.Item>
                      <DropdownMenu.Item
                        onSelect={() => handleExport('xlsx')}
                        className="cursor-pointer rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none data-[highlighted]:bg-[#F5F6F8]"
                      >
                        Export as Excel
                      </DropdownMenu.Item>
                      <DropdownMenu.Item
                        onSelect={() => handleExport('vcf')}
                        className="cursor-pointer rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#18181B] outline-none data-[highlighted]:bg-[#F5F6F8]"
                      >
                        Export as vCard
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>

                <Button variant="primary" onClick={handleOpenAdd}>
                  <Plus className="h-4 w-4" strokeWidth={1.85} />
                  Add Contact
                </Button>
              </div>
            )}
          </div>

          {/* Workspace Body */}
          <div className="mt-5">
            {activeNav === 'dashboard' && (
              <DashboardView
                timezone={timezone}
                onNavigate={handleSelectNav}
                onOpenContactById={(id) => openContactById(id, true)}
                onDirectoryChanged={async () => {
                  await Promise.all([loadDirectory(), loadAuxData()]);
                }}
              />
            )}

            {activeNav === 'groups' && (
              <GroupsView
                groups={groups}
                tags={tags}
                onRefresh={async () => {
                  await Promise.all([loadAuxData(), loadDirectory()]);
                }}
                onFilterByGroup={(gid) => {
                  setGroupFilter(gid);
                  navigate('/contacts');
                }}
                onFilterByTag={(tag) => {
                  setTagFilter(tag);
                  navigate('/contacts');
                }}
              />
            )}

            {activeNav === 'reminders' && (
              <RemindersView
                timezone={timezone}
                onOpenContactById={(id) => openContactById(id, true)}
                onCountsChange={setPendingRemindersCount}
              />
            )}

            {activeNav === 'trash' && (
              <TrashView
                timezone={timezone}
                onDirectoryChanged={async () => {
                  await Promise.all([loadDirectory(), loadAuxData()]);
                }}
              />
            )}

            {activeNav === 'settings' && (
              <SettingsView onRestoreSampleData={() => handleSeedSample(true)} />
            )}

            {isDirectoryView && (
              <div className="space-y-4">
                {activeNav === 'categories' && (
                  <div
                    role="tablist"
                    aria-label="Contact categories"
                    className="flex flex-wrap items-center gap-1.5 border-b border-[#E4E4E7] pb-3"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={categoryFilter === 'All'}
                      onClick={() => {
                        setCategoryFilter('All');
                        setPage(1);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[13px] transition-colors duration-150',
                        categoryFilter === 'All'
                          ? 'bg-[#18181B] font-medium text-white'
                          : 'bg-white border border-[#E4E4E7] text-[#52525B] hover:bg-[#F5F6F8] hover:text-[#18181B]'
                      )}
                    >
                      <span>All</span>
                      <span className="text-[12px] opacity-75 tabular-nums">
                        {summary.allCount}
                      </span>
                    </button>
                    {CONTACT_CATEGORIES.map((category) => {
                      const active = categoryFilter === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            setCategoryFilter(category);
                            setPage(1);
                          }}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[13px] transition-colors duration-150',
                            active
                              ? 'bg-[#18181B] font-medium text-white'
                              : 'bg-white border border-[#E4E4E7] text-[#52525B] hover:bg-[#F5F6F8] hover:text-[#18181B]'
                          )}
                        >
                          <span>{category}</span>
                          <span className="text-[12px] opacity-75 tabular-nums">
                            {summary.categoryCounts[category] ?? 0}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <ContactsToolbar
                  searchInputRef={searchInputRef}
                  searchInput={searchInput}
                  onSearchChange={(val) => {
                    setSearchInput(val);
                    setPage(1);
                  }}
                  categoryFilter={categoryFilter}
                  onCategoryChange={(val) => {
                    setCategoryFilter(val);
                    setPage(1);
                  }}
                  groupFilter={groupFilter}
                  onGroupFilterChange={(val) => {
                    setGroupFilter(val);
                    setPage(1);
                  }}
                  tagFilter={tagFilter}
                  onTagFilterChange={(val) => {
                    setTagFilter(val);
                    setPage(1);
                  }}
                  createdFrom={createdFrom}
                  createdTo={createdTo}
                  onDateRangeChange={(from, to) => {
                    setCreatedFrom(from);
                    setCreatedTo(to);
                    setPage(1);
                  }}
                  availableGroups={groups}
                  availableTags={tags}
                  sortValue={`${sortBy}:${sortOrder}`}
                  onSortChange={(field, order) => {
                    setSortBy(field);
                    setSortOrder(order);
                    setPage(1);
                    savePreferences({
                      savedFilters: {
                        sortBy: field,
                        sortOrder: order,
                        category: categoryFilter,
                      },
                    }).catch(() => {});
                  }}
                  viewMode={viewMode}
                  onViewModeChange={handleViewModeChange}
                  visibleColumns={visibleColumns}
                  onToggleColumn={handleToggleColumn}
                  hasActiveFilters={hasActiveFilters}
                  onClearFilters={handleClearFilters}
                  selectedCount={selectedIdList.length}
                  onClearSelection={() => setSelectedIds({})}
                  onBulkExport={(fmt) => handleExport(fmt, selectedIdList)}
                  onBulkAssignGroup={handleBulkAssignGroup}
                  onBulkDelete={() => setBulkDeleteOpen(true)}
                />

                {loadError && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#DC2626]"
                  >
                    <span>{loadError}</span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={loadDirectory}
                      className="border-[#FECACA] bg-white text-[#18181B]"
                    >
                      Retry
                    </Button>
                  </div>
                )}

                <ContactsTable
                  contacts={contacts}
                  loading={loading}
                  selectedIds={selectedIds}
                  activeContactId={detailOpen ? (detailContact?._id ?? null) : null}
                  showJobTitleInTable={prefs?.showJobTitleInTable ?? true}
                  visibleColumns={visibleColumns}
                  viewMode={viewMode}
                  pagination={pagination}
                  hasActiveFilters={hasActiveFilters}
                  onToggleSelect={handleToggleSelect}
                  onToggleSelectAll={handleToggleSelectAll}
                  onSelectContact={handleSelectContact}
                  onEditContact={handleOpenEdit}
                  onDeleteContact={(c) => setDeleteTarget(c)}
                  onToggleFavorite={handleToggleFavorite}
                  onCopyEmail={(email) => handleCopy(email, 'Email address')}
                  onDownloadVCard={handleDownloadVCard}
                  onOpenQrShare={(c) => setQrContact(c)}
                  onPageChange={(nextPage) => setPage(nextPage)}
                  onPageSizeChange={(nextLimit) => {
                    setLimit(nextLimit);
                    setPage(1);
                  }}
                  onAddContact={handleOpenAdd}
                  onClearFilters={handleClearFilters}
                  onSeedSample={
                    activeNav === 'all' && summary.allCount === 0
                      ? () => handleSeedSample(false)
                      : undefined
                  }
                />
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Command Palette (Ctrl + K) */}
      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        onNavigate={handleSelectNav}
        onOpenAddContact={handleOpenAdd}
        onOpenImport={() => setImportOpen(true)}
        onSelectContact={handleSelectContact}
      />

      {/* Contact Details Drawer */}
      <ContactDetailDrawer
        contact={detailContact}
        activities={detailActivities}
        timezone={timezone}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onEdit={(c) => {
          setDetailOpen(false);
          handleOpenEdit(c);
        }}
        onDelete={(c) => setDeleteTarget(c)}
        onToggleFavorite={handleToggleFavorite}
        onCopy={handleCopy}
        onDownloadVCard={handleDownloadVCard}
        onOpenQrShare={(c) => setQrContact(c)}
        onOpenAddReminder={(c) => {
          setReminderModalContact(c);
          setReminderModalOpen(true);
        }}
        onUploadAvatar={handleUploadAvatar}
        onRemoveAvatar={handleRemoveAvatar}
      />

      {/* Add / Edit Contact Drawer */}
      <ContactFormDrawer
        open={formOpen}
        onOpenChange={setFormOpen}
        editingContact={editingContact}
        availableGroups={groups}
        defaultCountryCode={prefs?.defaultCountryCode ?? '+1'}
        onSubmitContact={handleSubmitContact}
        onOpenDuplicateMerge={
          editingContact
            ? (dup) => setMergePair({ primary: dup, secondary: editingContact })
            : undefined
        }
      />

      {/* Import Wizard */}
      <ImportWizardDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImportComplete={async () => {
          await Promise.all([loadDirectory(), loadAuxData()]);
        }}
      />

      {/* QR Code Share */}
      <QrShareDialog
        contact={qrContact}
        open={Boolean(qrContact)}
        onOpenChange={(open) => {
          if (!open) setQrContact(null);
        }}
      />

      {/* Add Reminder for Contact */}
      <ReminderFormDialog
        open={reminderModalOpen}
        onOpenChange={setReminderModalOpen}
        linkedContact={reminderModalContact}
        onCreated={loadAuxData}
      />

      {/* Side-by-side Duplicate Merge */}
      <DuplicateCompareModal
        open={Boolean(mergePair)}
        onOpenChange={(open) => {
          if (!open) setMergePair(null);
        }}
        primary={mergePair?.primary ?? null}
        secondary={mergePair?.secondary ?? null}
        onConfirmMerge={async (primaryId, secondaryId, mergedData) => {
          await mergeContacts({ primaryId, secondaryId, mergedData });
          notify('Contacts merged successfully.');
          await Promise.all([loadDirectory(), loadAuxData()]);
        }}
      />

      {/* Single Soft-Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Move contact to Trash"
        description={
          deleteTarget
            ? `Move ${deleteTarget.firstName} ${deleteTarget.lastName} to Trash? You can restore them within 30 days.`
            : ''
        }
        confirmLabel="Move to Trash"
        loading={deleting}
        onConfirm={handleConfirmDeleteSingle}
      />

      {/* Bulk Soft-Delete Confirmation */}
      <ConfirmDialog
        open={bulkDeleteOpen}
        onOpenChange={setBulkDeleteOpen}
        title={`Move ${selectedIdList.length} contact(s) to Trash`}
        description="Selected contacts will be moved to Trash and automatically deleted after 30 days."
        confirmLabel="Move to Trash"
        loading={deleting}
        onConfirm={handleConfirmBulkDelete}
      />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <RegisterPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/reset-password"
        element={
          <PublicOnlyRoute>
            <ResetPasswordPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Navigate to="/contacts" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <ContactXWorkspace />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
