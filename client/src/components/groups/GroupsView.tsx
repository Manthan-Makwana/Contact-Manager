import { useState, type FormEvent } from 'react';
import { FolderPlus, Pencil, Tag, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import {
  createGroup,
  deleteGroup,
  getApiErrorMessage,
  updateGroup,
} from '@/lib/api';
import type { ContactGroup } from '@/types/contact';

interface GroupsViewProps {
  groups: ContactGroup[];
  tags: Array<{ name: string; count: number }>;
  onRefresh: () => Promise<void>;
  onFilterByGroup: (groupId: string) => void;
  onFilterByTag: (tag: string) => void;
}

export function GroupsView({
  groups,
  tags,
  onRefresh,
  onFilterByGroup,
  onFilterByTag,
}: GroupsViewProps) {
  const { notify } = useToast();
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ContactGroup | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await createGroup({ name: newName.trim(), description: newDesc.trim() });
      setNewName('');
      setNewDesc('');
      notify('Group created.');
      await onRefresh();
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to create group.'), 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveRename = async (id: string) => {
    if (!editName.trim()) return;
    try {
      await updateGroup(id, { name: editName.trim() });
      setEditingId(null);
      notify('Group renamed.');
      await onRefresh();
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to rename group.'), 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteGroup(deleteTarget._id);
      setDeleteTarget(null);
      notify('Group deleted.');
      await onRefresh();
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to delete group.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Create Group Form */}
      <form
        onSubmit={handleCreate}
        className="flex flex-col gap-3 rounded-[8px] border border-[#E4E4E7] bg-white p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="new-group-name"
            className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
          >
            Group name
          </label>
          <input
            id="new-group-name"
            type="text"
            required
            placeholder="e.g. Executive Sponsors"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-9 w-full rounded-[6px] border border-[#E4E4E7] bg-white px-3 text-[13.5px] text-[#18181B]"
          />
        </div>
        <div className="flex-1">
          <label
            htmlFor="new-group-desc"
            className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
          >
            Description (optional)
          </label>
          <input
            id="new-group-desc"
            type="text"
            placeholder="Purpose or segment notes"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            className="h-9 w-full rounded-[6px] border border-[#E4E4E7] bg-white px-3 text-[13.5px] text-[#18181B]"
          />
        </div>
        <Button type="submit" variant="primary" disabled={creating}>
          <FolderPlus className="h-4 w-4" strokeWidth={1.75} />
          {creating ? 'Creating...' : 'Create Group'}
        </Button>
      </form>

      {/* Groups Table */}
      <div className="overflow-hidden rounded-[8px] border border-[#E4E4E7] bg-white">
        <div className="border-b border-[#E4E4E7] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-[#18181B]">
            Contact Groups ({groups.length})
          </h2>
        </div>

        {groups.length === 0 ? (
          <div className="px-5 py-10 text-center text-[13.5px] text-[#71717A]">
            No groups created yet. Use the form above to organize contacts into custom groups.
          </div>
        ) : (
          <ul className="divide-y divide-[#E4E4E7]">
            {groups.map((group) => (
              <li
                key={group._id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#F5F6F8]"
              >
                <div className="min-w-0 flex-1">
                  {editingId === group._id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="h-8 rounded-[6px] border border-[#E4E4E7] bg-white px-2.5 text-[13px]"
                      />
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleSaveRename(group._id)}
                      >
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onFilterByGroup(group._id)}
                      className="text-left"
                    >
                      <div className="text-[14px] font-medium text-[#18181B] hover:text-[#2563EB]">
                        {group.name}
                      </div>
                      {group.description && (
                        <div className="text-[12.5px] text-[#71717A]">
                          {group.description}
                        </div>
                      )}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onFilterByGroup(group._id)}
                    className="rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-2.5 py-0.5 text-[12px] font-medium text-[#52525B] tabular-nums hover:text-[#18181B]"
                  >
                    {group.contactCount} contact{group.contactCount === 1 ? '' : 's'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Rename ${group.name}`}
                    onClick={() => {
                      setEditingId(group._id);
                      setEditName(group.name);
                    }}
                    className="rounded-[6px] p-1.5 text-[#71717A] hover:bg-[#EAECEF] hover:text-[#18181B]"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${group.name}`}
                    onClick={() => setDeleteTarget(group)}
                    className="rounded-[6px] p-1.5 text-[#71717A] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Tags Directory */}
      <div className="rounded-[8px] border border-[#E4E4E7] bg-white p-5">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-[#71717A]" strokeWidth={1.75} />
          <h2 className="text-[15px] font-semibold text-[#18181B]">
            Tags ({tags.length})
          </h2>
        </div>
        {tags.length === 0 ? (
          <p className="mt-3 text-[13px] text-[#71717A]">
            No tags assigned yet. Add tags when creating or editing contacts.
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {tags.map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() => onFilterByTag(t.name)}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-2.5 py-1 text-[12.5px] text-[#18181B] transition-colors hover:bg-[#F5F6F8]"
              >
                <span>#{t.name}</span>
                <span className="text-[11.5px] text-[#71717A] tabular-nums">
                  {t.count}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete group"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? Contacts in this group will not be deleted.`
            : ''
        }
        confirmLabel="Delete group"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
