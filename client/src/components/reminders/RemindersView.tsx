import { useCallback, useEffect, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  BellPlus,
  Cake,
  Check,
  Clock,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import {
  createReminder,
  deleteReminder,
  fetchReminders,
  getApiErrorMessage,
  updateReminder,
} from '@/lib/api';
import { cn, formatDateTime } from '@/lib/format';
import type { Contact, Reminder } from '@/types/contact';

interface ReminderFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  linkedContact?: Contact | null;
  onCreated: () => Promise<void>;
}

const REMINDER_TYPE_OPTIONS = [
  { value: 'follow_up', label: 'Follow-up' },
  { value: 'birthday', label: 'Birthday' },
  { value: 'custom', label: 'Custom' },
];

export function ReminderFormDialog({
  open,
  onOpenChange,
  linkedContact,
  onCreated,
}: ReminderFormDialogProps) {
  const { notify } = useToast();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'follow_up' | 'birthday' | 'custom'>('follow_up');
  const [dueAt, setDueAt] = useState('');
  const [notes, setNotes] = useState('');
  const [recurringAnnual, setRecurringAnnual] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      tomorrow.setMinutes(0, 0, 0);
      const localIso = new Date(
        tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000
      )
        .toISOString()
        .slice(0, 16);

      setTitle(
        linkedContact
          ? `Follow up with ${linkedContact.firstName} ${linkedContact.lastName}`
          : ''
      );
      setType('follow_up');
      setDueAt(localIso);
      setNotes('');
      setRecurringAnnual(false);
    }
  }, [open, linkedContact]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueAt) return;
    setSaving(true);
    try {
      await createReminder({
        contactId: linkedContact?._id ?? null,
        title: title.trim(),
        type,
        dueAt: new Date(dueAt).toISOString(),
        notes: notes.trim(),
        recurringAnnual: type === 'birthday' ? true : recurringAnnual,
      });
      notify('Reminder scheduled.');
      onOpenChange(false);
      await onCreated();
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to create reminder.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="cx-overlay fixed inset-0 z-50 bg-[#18181B]/25" />
        <Dialog.Content
          aria-describedby={undefined}
          className="cx-modal fixed left-1/2 top-1/2 z-50 w-[calc(100vw-32px)] max-w-[440px] rounded-[8px] border border-[#E4E4E7] bg-white shadow-[0_16px_40px_rgba(24,24,27,0.14)] focus:outline-none"
        >
          <div className="flex items-center justify-between border-b border-[#E4E4E7] px-6 py-4">
            <Dialog.Title className="text-[16px] font-semibold text-[#18181B]">
              New Reminder
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close reminder dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#71717A] hover:bg-[#F5F6F8]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            {linkedContact && (
              <div className="rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-3 py-2 text-[12.5px] text-[#52525B]">
                Linked to{' '}
                <strong className="text-[#18181B]">
                  {linkedContact.firstName} {linkedContact.lastName}
                </strong>
              </div>
            )}

            <div>
              <label
                htmlFor="rem-title"
                className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
              >
                Title <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="rem-title"
                type="text"
                required
                placeholder="Send Q4 proposal follow-up"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-9 w-full rounded-[6px] border border-[#E4E4E7] bg-white px-3 text-[13.5px] text-[#18181B]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="rem-type"
                  className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
                >
                  Type
                </label>
                <Select
                  id="rem-type"
                  value={type}
                  onValueChange={(v) =>
                    setType(v as 'follow_up' | 'birthday' | 'custom')
                  }
                  options={REMINDER_TYPE_OPTIONS}
                  className="w-full"
                />
              </div>
              <div>
                <label
                  htmlFor="rem-due"
                  className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
                >
                  Date & time <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="rem-due"
                  type="datetime-local"
                  required
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                  className="h-9 w-full rounded-[6px] border border-[#E4E4E7] bg-white px-2.5 text-[13px] text-[#18181B]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="rem-notes"
                className="mb-1.5 block text-[12px] font-medium text-[#3F3F46]"
              >
                Notes (optional)
              </label>
              <textarea
                id="rem-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Context or agenda items..."
                className="w-full rounded-[6px] border border-[#E4E4E7] bg-white px-3 py-2 text-[13.5px] text-[#18181B]"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#18181B]">
              <Checkbox
                checked={type === 'birthday' ? true : recurringAnnual}
                onCheckedChange={setRecurringAnnual}
              />
              <span>Repeat annually</span>
            </label>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E4E7] pt-4">
              <Button
                variant="secondary"
                onClick={() => onOpenChange(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Create Reminder'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface RemindersViewProps {
  timezone?: string;
  onOpenContactById: (id: string) => void;
  onCountsChange?: (pending: number) => void;
}

export function RemindersView({
  timezone,
  onOpenContactById,
  onCountsChange,
}: RemindersViewProps) {
  const { notify } = useToast();
  const [tab, setTab] = useState<'pending' | 'overdue' | 'upcoming' | 'completed' | 'all'>('pending');
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [counts, setCounts] = useState({
    overdue: 0,
    upcoming: 0,
    completed: 0,
    pending: 0,
  });
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchReminders(tab);
      setReminders(res.data);
      setCounts(res.counts);
      onCountsChange?.(res.counts.pending);
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to load reminders.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, notify, onCountsChange]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleComplete = async (reminder: Reminder) => {
    try {
      await updateReminder(reminder._id, { completed: !reminder.completed });
      notify(
        reminder.completed
          ? 'Reminder reopened.'
          : reminder.recurringAnnual
            ? 'Marked complete and scheduled next year.'
            : 'Reminder completed.'
      );
      await load();
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to update reminder.'), 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteReminder(id);
      notify('Reminder deleted.');
      await load();
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to delete reminder.'), 'error');
    }
  };

  const nowMs = Date.now();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'pending' as const, label: 'Pending', count: counts.pending },
            { id: 'overdue' as const, label: 'Overdue', count: counts.overdue },
            { id: 'upcoming' as const, label: 'Upcoming', count: counts.upcoming },
            { id: 'completed' as const, label: 'Completed', count: counts.completed },
            { id: 'all' as const, label: 'All' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-[13px] transition-colors',
                tab === item.id
                  ? 'bg-[#18181B] font-medium text-white'
                  : 'border border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F5F6F8]'
              )}
            >
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span className="text-[11.5px] opacity-75 tabular-nums">
                  {item.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <BellPlus className="h-4 w-4" strokeWidth={1.75} />
          Add Reminder
        </Button>
      </div>

      <div className="overflow-hidden rounded-[8px] border border-[#E4E4E7] bg-white">
        {loading ? (
          <div className="divide-y divide-[#E4E4E7]">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-16 px-5 py-3 animate-pulse bg-[#FAFAFA]" />
            ))}
          </div>
        ) : reminders.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Clock className="mx-auto h-6 w-6 text-[#A1A1AA]" strokeWidth={1.6} />
            <h3 className="mt-3 text-[15px] font-semibold text-[#18181B]">
              No reminders in this view
            </h3>
            <p className="mt-1 text-[13px] text-[#71717A]">
              Schedule follow-ups or add birthdays to contacts to track upcoming dates
              {timezone ? ` (${timezone})` : ''}.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E4E4E7]">
            {reminders.map((rem) => {
              const isOverdue =
                !rem.completed && new Date(rem.dueAt).getTime() < nowMs;
              return (
                <li
                  key={rem._id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#F5F6F8]"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(rem)}
                      aria-label={
                        rem.completed ? 'Reopen reminder' : 'Mark reminder complete'
                      }
                      className={cn(
                        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border transition-colors',
                        rem.completed
                          ? 'border-[#15803D] bg-[#15803D] text-white'
                          : 'border-[#D4D4D8] bg-white hover:border-[#2563EB]'
                      )}
                    >
                      {rem.completed && <Check className="h-3.5 w-3.5" strokeWidth={2.2} />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'text-[14px] font-medium',
                            rem.completed
                              ? 'line-through text-[#A1A1AA]'
                              : 'text-[#18181B]'
                          )}
                        >
                          {rem.title}
                        </span>
                        {rem.type === 'birthday' && (
                          <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-1.5 py-0.5 text-[11px] text-[#52525B]">
                            <Cake className="h-3 w-3" />
                            Birthday
                          </span>
                        )}
                        {rem.recurringAnnual && (
                          <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-1.5 py-0.5 text-[11px] text-[#52525B]">
                            <RotateCcw className="h-2.5 w-2.5" />
                            Annual
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12.5px] text-[#71717A]">
                        {rem.contactId && (
                          <button
                            type="button"
                            onClick={() => onOpenContactById(rem.contactId!._id)}
                            className="font-medium text-[#2563EB] hover:underline"
                          >
                            {rem.contactId.firstName} {rem.contactId.lastName}
                          </button>
                        )}
                        {rem.notes && <span>· {rem.notes}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        'text-[12.5px] tabular-nums',
                        isOverdue ? 'font-medium text-[#DC2626]' : 'text-[#71717A]'
                      )}
                    >
                      {formatDateTime(rem.dueAt, timezone)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(rem._id)}
                      aria-label="Delete reminder"
                      className="rounded-[6px] p-1.5 text-[#A1A1AA] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ReminderFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={load}
      />
    </div>
  );
}
