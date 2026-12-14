import { useState, type FormEvent } from 'react';
import { Download, LogOut, RefreshCw, Trash2 } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import {
  changePassword,
  deleteUserAccount,
  exportContactsFile,
  getApiErrorMessage,
  updateProfile,
} from '@/lib/api';
import type { ThemeMode } from '@/types/contact';

interface SettingsViewProps {
  onRestoreSampleData: () => Promise<void>;
}

const PAGE_SIZE_OPTIONS = [
  { value: '10', label: '10 rows per page' },
  { value: '25', label: '25 rows per page' },
  { value: '50', label: '50 rows per page' },
];

const THEME_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

const COUNTRY_CODE_OPTIONS = [
  { value: '+1', label: '+1 (US / Canada)' },
  { value: '+44', label: '+44 (UK)' },
  { value: '+49', label: '+49 (Germany)' },
  { value: '+33', label: '+33 (France)' },
  { value: '+91', label: '+91 (India)' },
  { value: '+65', label: '+65 (Singapore)' },
  { value: '+61', label: '+61 (Australia)' },
];

const TIMEZONE_OPTIONS = [
  { value: 'UTC', label: 'UTC' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PT)' },
  { value: 'America/New_York', label: 'America/New_York (ET)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
  { value: 'Europe/Berlin', label: 'Europe/Berlin (CET)' },
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST)' },
];

const INPUT_CLASS =
  'h-9 w-full rounded-[6px] border border-[#E4E4E7] bg-white px-3 text-[13.5px] text-[#18181B]';

export function SettingsView({ onRestoreSampleData }: SettingsViewProps) {
  const { user, setUser, savePreferences, logout } = useAuth();
  const { notify } = useToast();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [seeding, setSeeding] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  if (!user) return null;
  const prefs = user.preferences;

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await updateProfile({ name, email });
      setUser(updated);
      notify('Profile updated.');
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to update profile.'), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      notify('Password updated successfully.');
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to change password.'), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleExportAll = async (format: 'csv' | 'xlsx' | 'vcf') => {
    try {
      const blob = await exportContactsFile({ format });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `contactx-backup-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify(`Exported all contacts as ${format.toUpperCase()}.`);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to export contacts.'), 'error');
    }
  };

  const handleRestore = async () => {
    setSeeding(true);
    try {
      await onRestoreSampleData();
    } finally {
      setSeeding(false);
    }
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    setDeletingAccount(true);
    try {
      await deleteUserAccount(deletePassword);
      setDeleteModalOpen(false);
      await logout();
    } catch (err) {
      notify(getApiErrorMessage(err, 'Incorrect password.'), 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="max-w-[760px] space-y-6">
      {/* Personal Profile */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-[8px] border border-[#E4E4E7] bg-white"
      >
        <div className="border-b border-[#E4E4E7] px-6 py-4">
          <h2 className="text-[16px] font-semibold text-[#18181B]">
            Personal Profile
          </h2>
          <p className="mt-0.5 text-[13px] text-[#71717A]">
            Manage your account name and login email address.
          </p>
        </div>
        <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-name"
              className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
            >
              Full name
            </label>
            <input
              id="settings-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label
              htmlFor="settings-email"
              className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
            >
              Email address
            </label>
            <input
              id="settings-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>
        <div className="flex justify-end border-t border-[#E4E4E7] px-6 py-3">
          <Button type="submit" variant="primary" size="sm" disabled={savingProfile}>
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </Button>
        </div>
      </form>

      {/* Password Management */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-[8px] border border-[#E4E4E7] bg-white"
      >
        <div className="border-b border-[#E4E4E7] px-6 py-4">
          <h2 className="text-[16px] font-semibold text-[#18181B]">
            Password & Security
          </h2>
          <p className="mt-0.5 text-[13px] text-[#71717A]">
            Update your password to keep your directory secure.
          </p>
        </div>
        <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-cur-pw"
              className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
            >
              Current password
            </label>
            <input
              id="settings-cur-pw"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label
              htmlFor="settings-new-pw"
              className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
            >
              New password (min 8 chars)
            </label>
            <input
              id="settings-new-pw"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-[#E4E4E7] px-6 py-3">
          <Button variant="secondary" size="sm" onClick={logout}>
            <LogOut className="h-3.5 w-3.5 text-[#71717A]" />
            Sign out
          </Button>
          <Button type="submit" variant="secondary" size="sm" disabled={savingPassword}>
            {savingPassword ? 'Updating...' : 'Update Password'}
          </Button>
        </div>
      </form>

      {/* Appearance & Regional */}
      <div className="rounded-[8px] border border-[#E4E4E7] bg-white">
        <div className="border-b border-[#E4E4E7] px-6 py-4">
          <h2 className="text-[16px] font-semibold text-[#18181B]">
            Appearance, Region & Display
          </h2>
          <p className="mt-0.5 text-[13px] text-[#71717A]">
            Preferences are persisted to your account across sessions.
          </p>
        </div>

        <div className="divide-y divide-[#E4E4E7]">
          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[14px] font-medium text-[#18181B]">Theme</div>
              <div className="text-[12.5px] text-[#71717A]">
                Select light, dark, or match your system appearance.
              </div>
            </div>
            <Select
              aria-label="Theme"
              value={prefs.theme}
              onValueChange={async (val) => {
                await savePreferences({ theme: val as ThemeMode });
                notify('Theme updated.');
              }}
              options={THEME_OPTIONS}
              className="w-full sm:w-[190px]"
            />
          </div>

          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[14px] font-medium text-[#18181B]">Timezone</div>
              <div className="text-[12.5px] text-[#71717A]">
                Used for reminders, birthdays, and activity timestamps.
              </div>
            </div>
            <Select
              aria-label="Timezone"
              value={prefs.timezone}
              onValueChange={async (val) => {
                await savePreferences({ timezone: val });
                notify('Timezone updated.');
              }}
              options={TIMEZONE_OPTIONS}
              className="w-full sm:w-[220px]"
            />
          </div>

          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[14px] font-medium text-[#18181B]">
                Default country code
              </div>
              <div className="text-[12.5px] text-[#71717A]">
                Placeholder prefix when adding new phone numbers.
              </div>
            </div>
            <Select
              aria-label="Default country code"
              value={prefs.defaultCountryCode}
              onValueChange={async (val) => {
                await savePreferences({ defaultCountryCode: val });
                notify('Default country code updated.');
              }}
              options={COUNTRY_CODE_OPTIONS}
              className="w-full sm:w-[190px]"
            />
          </div>

          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[14px] font-medium text-[#18181B]">
                Default page size
              </div>
              <div className="text-[12.5px] text-[#71717A]">
                Rows displayed per page in the contact table.
              </div>
            </div>
            <Select
              aria-label="Default page size"
              value={String(prefs.defaultPageSize)}
              onValueChange={async (val) => {
                await savePreferences({ defaultPageSize: Number(val) });
                notify('Default page size updated.');
              }}
              options={PAGE_SIZE_OPTIONS}
              className="w-full sm:w-[190px]"
            />
          </div>

          <div className="flex items-center justify-between gap-4 px-6 py-4">
            <div>
              <div className="text-[14px] font-medium text-[#18181B]">
                Show job title in contact row
              </div>
              <div className="text-[12.5px] text-[#71717A]">
                Display designation subtitle beneath the contact name.
              </div>
            </div>
            <Checkbox
              aria-label="Show job title in contact row"
              checked={prefs.showJobTitleInTable}
              onCheckedChange={async (checked) => {
                await savePreferences({ showJobTitleInTable: checked });
                notify('Display preference updated.');
              }}
            />
          </div>
        </div>
      </div>

      {/* Notification Preferences */}
      <div className="rounded-[8px] border border-[#E4E4E7] bg-white">
        <div className="border-b border-[#E4E4E7] px-6 py-4">
          <h2 className="text-[16px] font-semibold text-[#18181B]">
            Notification Preferences
          </h2>
        </div>
        <div className="divide-y divide-[#E4E4E7]">
          <div className="flex items-center justify-between gap-4 px-6 py-4">
            <div>
              <div className="text-[14px] font-medium text-[#18181B]">
                Birthday reminders
              </div>
              <div className="text-[12.5px] text-[#71717A]">
                Highlight upcoming contact birthdays in the notification center.
              </div>
            </div>
            <Checkbox
              checked={prefs.notifications?.birthdayReminders ?? true}
              onCheckedChange={(checked) =>
                savePreferences({
                  notifications: {
                    ...prefs.notifications,
                    birthdayReminders: checked,
                  },
                })
              }
            />
          </div>
          <div className="flex items-center justify-between gap-4 px-6 py-4">
            <div>
              <div className="text-[14px] font-medium text-[#18181B]">
                Follow-up reminders
              </div>
              <div className="text-[12.5px] text-[#71717A]">
                Show pending and overdue follow-up alerts.
              </div>
            </div>
            <Checkbox
              checked={prefs.notifications?.followUpReminders ?? true}
              onCheckedChange={(checked) =>
                savePreferences({
                  notifications: {
                    ...prefs.notifications,
                    followUpReminders: checked,
                  },
                })
              }
            />
          </div>
        </div>
      </div>

      {/* Data Export & Sample Data */}
      <div className="rounded-[8px] border border-[#E4E4E7] bg-white">
        <div className="border-b border-[#E4E4E7] px-6 py-4">
          <h2 className="text-[16px] font-semibold text-[#18181B]">
            Data Portability & Workspace Data
          </h2>
        </div>
        <div className="divide-y divide-[#E4E4E7]">
          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[14px] font-medium text-[#18181B]">
                Export full directory
              </div>
              <div className="text-[12.5px] text-[#71717A]">
                Download all active contacts in CSV, Excel, or vCard format.
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleExportAll('csv')}
              >
                <Download className="h-3.5 w-3.5 text-[#71717A]" />
                CSV
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleExportAll('xlsx')}
              >
                <Download className="h-3.5 w-3.5 text-[#71717A]" />
                Excel
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleExportAll('vcf')}
              >
                <Download className="h-3.5 w-3.5 text-[#71717A]" />
                vCard
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[14px] font-medium text-[#18181B]">
                Load sample directory
              </div>
              <div className="text-[12.5px] text-[#71717A]">
                Populates 16 sample enterprise contacts, groups, and a reminder.
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={handleRestore} disabled={seeding}>
              <RefreshCw
                className={seeding ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'}
              />
              {seeding ? 'Seeding...' : 'Reset sample data'}
            </Button>
          </div>
        </div>
      </div>

      {/* Danger Zone: Account Deletion */}
      <div className="rounded-[8px] border border-[#FECACA] bg-white">
        <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[14px] font-semibold text-[#DC2626]">
              Delete Account
            </div>
            <div className="text-[12.5px] text-[#71717A]">
              Permanently deletes your account, contacts, groups, reminders, and history.
            </div>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setDeleteModalOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Account
          </Button>
        </div>
      </div>

      <Dialog.Root open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="cx-overlay fixed inset-0 z-50 bg-[#18181B]/25" />
          <Dialog.Content
            aria-describedby={undefined}
            className="cx-modal fixed left-1/2 top-1/2 z-50 w-[calc(100vw-32px)] max-w-[420px] rounded-[8px] border border-[#E4E4E7] bg-white p-6 shadow-[0_12px_32px_rgba(24,24,27,0.12)]"
          >
            <Dialog.Title className="text-[16px] font-semibold text-[#18181B]">
              Confirm account deletion
            </Dialog.Title>
            <p className="mt-2 text-[13.5px] text-[#71717A]">
              Enter your current password to permanently delete your ContactX account and all stored records.
            </p>
            <form onSubmit={handleDeleteAccount} className="mt-4 space-y-4">
              <input
                type="password"
                required
                placeholder="Enter your password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                className={INPUT_CLASS}
              />
              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setDeleteModalOpen(false)}
                  disabled={deletingAccount}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="danger"
                  disabled={deletingAccount}
                >
                  {deletingAccount ? 'Deleting...' : 'Delete Forever'}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
