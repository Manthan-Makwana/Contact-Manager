import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import {
  bulkDeleteContacts,
  bulkRestoreContacts,
  deleteContact,
  emptyTrash,
  fetchContacts,
  getApiErrorMessage,
  restoreContact,
} from '@/lib/api';
import { formatShortDate } from '@/lib/format';
import type { Contact } from '@/types/contact';

interface TrashViewProps {
  timezone?: string;
  onDirectoryChanged: () => Promise<void>;
}

function getDaysRemaining(deletedAt?: string | null): number {
  if (!deletedAt) return 30;
  const elapsedDays = Math.floor(
    (Date.now() - new Date(deletedAt).getTime()) / (24 * 60 * 60 * 1000)
  );
  return Math.max(0, 30 - elapsedDays);
}

export function TrashView({ timezone, onDirectoryChanged }: TrashViewProps) {
  const { notify } = useToast();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [permanentTarget, setPermanentTarget] = useState<Contact | null>(null);
  const [bulkPermanentOpen, setBulkPermanentOpen] = useState(false);
  const [emptyTrashOpen, setEmptyTrashOpen] = useState(false);
  const [processing, setProcessing] = useState(false);

  const selectedList = Object.keys(selectedIds).filter((id) => selectedIds[id]);

  const loadTrash = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchContacts({ trashed: true, limit: 100 });
      setContacts(res.data);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to load Trash.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadTrash();
  }, [loadTrash]);

  const handleRestoreOne = async (contact: Contact) => {
    try {
      await restoreContact(contact._id);
      notify(`Restored ${contact.firstName} ${contact.lastName}.`);
      setSelectedIds((prev) => {
        const next = { ...prev };
        delete next[contact._id];
        return next;
      });
      await Promise.all([loadTrash(), onDirectoryChanged()]);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to restore contact.'), 'error');
    }
  };

  const handleBulkRestore = async () => {
    if (selectedList.length === 0) return;
    setProcessing(true);
    try {
      const res = await bulkRestoreContacts(selectedList);
      setSelectedIds({});
      notify(res.message);
      await Promise.all([loadTrash(), onDirectoryChanged()]);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to restore selected contacts.'), 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmPermanentSingle = async () => {
    if (!permanentTarget) return;
    setProcessing(true);
    try {
      await deleteContact(permanentTarget._id, true);
      notify('Contact permanently deleted.');
      setPermanentTarget(null);
      await Promise.all([loadTrash(), onDirectoryChanged()]);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to delete contact permanently.'), 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmBulkPermanent = async () => {
    if (selectedList.length === 0) return;
    setProcessing(true);
    try {
      const res = await bulkDeleteContacts(selectedList, true);
      setSelectedIds({});
      setBulkPermanentOpen(false);
      notify(res.message);
      await Promise.all([loadTrash(), onDirectoryChanged()]);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to permanently delete contacts.'), 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleEmptyTrash = async () => {
    setProcessing(true);
    try {
      const res = await emptyTrash();
      setSelectedIds({});
      setEmptyTrashOpen(false);
      notify(res.message);
      await Promise.all([loadTrash(), onDirectoryChanged()]);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to empty Trash.'), 'error');
    } finally {
      setProcessing(false);
    }
  };

  const allSelected =
    contacts.length > 0 && contacts.every((c) => Boolean(selectedIds[c._id]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#E4E4E7] bg-white px-4 py-3">
        <p className="text-[13px] text-[#71717A]">
          Contacts in Trash are automatically deleted permanently after 30 days.
        </p>
        {contacts.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setEmptyTrashOpen(true)}
            className="border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Empty Trash
          </Button>
        )}
      </div>

      {selectedList.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#E4E4E7] bg-white px-4 py-2.5">
          <span className="text-[13px] font-medium text-[#18181B]">
            {selectedList.length} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={processing}
              onClick={handleBulkRestore}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore selected
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={processing}
              onClick={() => setBulkPermanentOpen(true)}
              className="border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete permanently
            </Button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-[8px] border border-[#E4E4E7] bg-white">
        {loading ? (
          <div className="divide-y divide-[#E4E4E7]">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-16 px-4 animate-pulse bg-[#FAFAFA]" />
            ))}
          </div>
        ) : contacts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Trash2 className="mx-auto h-6 w-6 text-[#A1A1AA]" strokeWidth={1.6} />
            <h3 className="mt-3 text-[15px] font-semibold text-[#18181B]">
              Trash is empty
            </h3>
            <p className="mt-1 text-[13px] text-[#71717A]">
              Deleted contacts appear here for 30 days before permanent removal.
            </p>
          </div>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[12px] font-medium text-[#71717A]">
              <tr>
                <th className="w-11 py-2.5 pl-4 pr-2">
                  <Checkbox
                    aria-label="Select all trashed contacts"
                    checked={allSelected}
                    onCheckedChange={(checked) => {
                      const next: Record<string, boolean> = {};
                      if (checked) {
                        for (const c of contacts) next[c._id] = true;
                      }
                      setSelectedIds(next);
                    }}
                  />
                </th>
                <th className="px-3 py-2.5">Contact</th>
                <th className="hidden sm:table-cell px-3 py-2.5">Deleted on</th>
                <th className="hidden md:table-cell px-3 py-2.5">Retention</th>
                <th className="py-2.5 pr-4 pl-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E7]">
              {contacts.map((c) => (
                <tr key={c._id} className="h-[62px] hover:bg-[#F5F6F8]">
                  <td className="pl-4 pr-2">
                    <Checkbox
                      aria-label={`Select ${c.firstName} ${c.lastName}`}
                      checked={Boolean(selectedIds[c._id])}
                      onCheckedChange={(checked) =>
                        setSelectedIds((prev) => ({
                          ...prev,
                          [c._id]: checked,
                        }))
                      }
                    />
                  </td>
                  <td className="px-3">
                    <div className="flex items-center gap-3">
                      <Avatar
                        firstName={c.firstName}
                        lastName={c.lastName}
                        avatarUrl={c.avatarUrl}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-medium text-[#18181B]">
                          {c.firstName} {c.lastName}
                        </div>
                        <div className="truncate text-[12px] text-[#71717A]">
                          {c.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="hidden sm:table-cell px-3 text-[13px] text-[#71717A] tabular-nums">
                    {c.deletedAt ? formatShortDate(c.deletedAt, timezone) : '—'}
                  </td>
                  <td className="hidden md:table-cell px-3 text-[12.5px] text-[#71717A] tabular-nums">
                    {getDaysRemaining(c.deletedAt)} days left
                  </td>
                  <td className="pr-4 pl-2 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleRestoreOne(c)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Restore
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setPermanentTarget(c)}
                        aria-label={`Permanently delete ${c.firstName} ${c.lastName}`}
                        className="px-2 text-[#DC2626] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(permanentTarget)}
        onOpenChange={(open) => {
          if (!open) setPermanentTarget(null);
        }}
        title="Permanently delete contact"
        description={
          permanentTarget
            ? `Permanently delete ${permanentTarget.firstName} ${permanentTarget.lastName}? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete permanently"
        loading={processing}
        onConfirm={handleConfirmPermanentSingle}
      />

      <ConfirmDialog
        open={bulkPermanentOpen}
        onOpenChange={setBulkPermanentOpen}
        title={`Permanently delete ${selectedList.length} contact(s)`}
        description="Selected contacts and their activity histories will be permanently removed. This cannot be undone."
        confirmLabel="Delete permanently"
        loading={processing}
        onConfirm={handleConfirmBulkPermanent}
      />

      <ConfirmDialog
        open={emptyTrashOpen}
        onOpenChange={setEmptyTrashOpen}
        title="Empty Trash"
        description="Permanently delete all contacts currently in Trash? This cannot be undone."
        confirmLabel="Empty Trash"
        loading={processing}
        onConfirm={handleEmptyTrash}
      />
    </div>
  );
}
