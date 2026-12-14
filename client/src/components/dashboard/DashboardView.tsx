import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Cake,
  Clock,
  GitMerge,
  RefreshCw,
  Star,
  Users,
} from 'lucide-react';
import { DuplicateCompareModal } from '@/components/contacts/DuplicateCompareModal';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import {
  fetchAnalyticsOverview,
  fetchDuplicatePairs,
  getApiErrorMessage,
  mergeContacts,
} from '@/lib/api';
import { formatBirthdayDisplay, formatDateTime } from '@/lib/format';
import type {
  AnalyticsOverview,
  ContactFormValues,
  DuplicatePair,
  NavSection,
} from '@/types/contact';

interface DashboardViewProps {
  timezone?: string;
  onNavigate: (nav: NavSection) => void;
  onOpenContactById: (id: string) => void;
  onDirectoryChanged: () => Promise<void>;
}

export function DashboardView({
  timezone,
  onNavigate,
  onOpenContactById,
  onDirectoryChanged,
}: DashboardViewProps) {
  const { notify } = useToast();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [duplicatePairs, setDuplicatePairs] = useState<DuplicatePair[]>([]);
  const [activePair, setActivePair] = useState<DuplicatePair | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAnalyticsOverview();
      setData(res);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard overview.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleOpenDuplicates = async () => {
    try {
      const pairs = await fetchDuplicatePairs();
      setDuplicatePairs(pairs);
      if (pairs.length > 0) {
        setActivePair(pairs[0]);
      } else {
        notify('No duplicate contacts detected.');
      }
    } catch (err) {
      notify(getApiErrorMessage(err, 'Failed to load duplicate pairs.'), 'error');
    }
  };

  const handleConfirmMerge = async (
    primaryId: string,
    secondaryId: string,
    mergedData: Partial<ContactFormValues>
  ) => {
    await mergeContacts({ primaryId, secondaryId, mergedData });
    notify('Contacts merged successfully.');
    await Promise.all([loadOverview(), onDirectoryChanged()]);
    const remaining = duplicatePairs.filter(
      (p) => p.primary._id !== primaryId && p.secondary._id !== secondaryId
    );
    setDuplicatePairs(remaining);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-[8px] border border-[#E4E4E7] bg-white animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 rounded-[8px] border border-[#E4E4E7] bg-white animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] p-4 text-[13px] text-[#DC2626]">
        {error || 'Unable to load overview.'}
      </div>
    );
  }

  const maxGrowth = Math.max(...data.monthlyGrowth.map((m) => m.count), 1);
  const maxGroup = Math.max(...data.groupDistribution.map((g) => g.count), 1);

  return (
    <div className="space-y-6">
      {/* Core Metrics Row */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('all')}
          className="rounded-[8px] border border-[#E4E4E7] bg-white p-4 text-left transition-colors duration-150 hover:bg-[#F5F6F8]"
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-[#71717A]">
            <span>Total Contacts</span>
            <Users className="h-4 w-4 text-[#A1A1AA]" strokeWidth={1.65} />
          </div>
          <div className="mt-2 text-[24px] font-semibold text-[#18181B] tabular-nums">
            {data.stats.totalContacts}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('favorites')}
          className="rounded-[8px] border border-[#E4E4E7] bg-white p-4 text-left transition-colors duration-150 hover:bg-[#F5F6F8]"
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-[#71717A]">
            <span>Favorites</span>
            <Star className="h-4 w-4 text-[#A1A1AA]" strokeWidth={1.65} />
          </div>
          <div className="mt-2 text-[24px] font-semibold text-[#18181B] tabular-nums">
            {data.stats.favoriteContacts}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('recent')}
          className="rounded-[8px] border border-[#E4E4E7] bg-white p-4 text-left transition-colors duration-150 hover:bg-[#F5F6F8]"
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-[#71717A]">
            <span>Added (14 days)</span>
            <Clock className="h-4 w-4 text-[#A1A1AA]" strokeWidth={1.65} />
          </div>
          <div className="mt-2 text-[24px] font-semibold text-[#18181B] tabular-nums">
            {data.stats.recentlyAddedCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reminders')}
          className="rounded-[8px] border border-[#E4E4E7] bg-white p-4 text-left transition-colors duration-150 hover:bg-[#F5F6F8]"
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-[#71717A]">
            <span>Pending Follow-Ups</span>
            <Bell className="h-4 w-4 text-[#A1A1AA]" strokeWidth={1.65} />
          </div>
          <div className="mt-2 text-[24px] font-semibold text-[#18181B] tabular-nums">
            {data.stats.pendingFollowUps}
          </div>
        </button>
      </div>

      {/* Duplicate Alert Strip (only shown when > 0 or always cleanly summarized) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#E4E4E7] bg-white px-5 py-3.5">
        <div className="flex items-center gap-2.5 text-[13.5px]">
          <GitMerge className="h-4 w-4 text-[#71717A]" strokeWidth={1.75} />
          <span>
            <strong className="font-semibold text-[#18181B] tabular-nums">
              {data.stats.duplicateCount}
            </strong>{' '}
            potential duplicate pair{data.stats.duplicateCount === 1 ? '' : 's'} detected
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={loadOverview}>
            <RefreshCw className="h-3.5 w-3.5 text-[#71717A]" />
            Refresh
          </Button>
          {data.stats.duplicateCount > 0 && (
            <Button variant="primary" size="sm" onClick={handleOpenDuplicates}>
              Review & Merge
            </Button>
          )}
        </div>
      </div>

      {/* Two-Column Breakdown */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Monthly Contact Growth */}
        <section className="rounded-[8px] border border-[#E4E4E7] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#18181B]">
            Monthly Contact Growth
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#71717A]">
            Contacts added over the past 6 months.
          </p>
          <div className="mt-4 space-y-3">
            {data.monthlyGrowth.map((item) => (
              <div
                key={item.label}
                className="grid grid-cols-[64px_1fr_40px] items-center gap-3 text-[12.5px]"
              >
                <span className="text-[#71717A]">{item.label}</span>
                <div className="h-2 overflow-hidden rounded-full bg-[#F4F4F5]">
                  <div
                    className="h-full rounded-full bg-[#2563EB]"
                    style={{
                      width: `${Math.round((item.count / maxGrowth) * 100)}%`,
                    }}
                  />
                </div>
                <span className="text-right font-medium text-[#18181B] tabular-nums">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Group Distribution */}
        <section className="rounded-[8px] border border-[#E4E4E7] bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-[#18181B]">
                Distribution by Group
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#71717A]">
                Active contacts assigned to custom groups.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('groups')}
              className="text-[12.5px] font-medium text-[#2563EB] hover:underline"
            >
              Manage groups
            </button>
          </div>
          {data.groupDistribution.length === 0 ? (
            <p className="mt-6 text-[13px] text-[#71717A]">
              No custom groups created yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.groupDistribution.map((g) => (
                <div
                  key={g.id}
                  className="grid grid-cols-[140px_1fr_40px] items-center gap-3 text-[12.5px]"
                >
                  <span className="truncate text-[#18181B]">{g.name}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-[#F4F4F5]">
                    <div
                      className="h-full rounded-full bg-[#52525B]"
                      style={{
                        width: `${Math.round((g.count / maxGroup) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="text-right font-medium text-[#18181B] tabular-nums">
                    {g.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Birthdays */}
        <section className="rounded-[8px] border border-[#E4E4E7] bg-white p-5">
          <div className="flex items-center gap-2">
            <Cake className="h-4 w-4 text-[#71717A]" strokeWidth={1.65} />
            <h2 className="text-[15px] font-semibold text-[#18181B]">
              Upcoming Birthdays (30 days)
            </h2>
          </div>
          {data.upcomingBirthdays.length === 0 ? (
            <p className="mt-4 text-[13px] text-[#71717A]">
              No upcoming birthdays in the next 30 days.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#E4E4E7]">
              {data.upcomingBirthdays.map((b) => (
                <li
                  key={b._id}
                  className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenContactById(b._id)}
                    className="min-w-0 text-left hover:text-[#2563EB]"
                  >
                    <div className="truncate font-medium text-[#18181B]">
                      {b.firstName} {b.lastName}
                    </div>
                    <div className="truncate text-[12px] text-[#71717A]">
                      {formatBirthdayDisplay(b.birthday)}
                    </div>
                  </button>
                  <span className="shrink-0 rounded-[6px] border border-[#E4E4E7] bg-[#F9FAFB] px-2 py-0.5 text-[12px] text-[#52525B] tabular-nums">
                    {b.daysAway === 0 ? 'Today' : `In ${b.daysAway}d`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Pending Follow-Ups */}
        <section className="rounded-[8px] border border-[#E4E4E7] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#18181B]">
              Pending Reminders
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('reminders')}
              className="text-[12.5px] font-medium text-[#2563EB] hover:underline"
            >
              View all
            </button>
          </div>
          {data.upcomingReminders.length === 0 ? (
            <p className="mt-4 text-[13px] text-[#71717A]">
              No pending reminders scheduled.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#E4E4E7]">
              {data.upcomingReminders.map((rem) => (
                <li
                  key={rem._id}
                  className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[#18181B]">
                      {rem.title}
                    </div>
                    {rem.contactId && (
                      <div className="truncate text-[12px] text-[#71717A]">
                        {rem.contactId.firstName} {rem.contactId.lastName}
                      </div>
                    )}
                  </div>
                  <span className="shrink-0 text-[12px] text-[#71717A] tabular-nums">
                    {formatDateTime(rem.dueAt, timezone)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <DuplicateCompareModal
        open={Boolean(activePair)}
        onOpenChange={(open) => {
          if (!open) setActivePair(null);
        }}
        primary={activePair?.primary ?? null}
        secondary={activePair?.secondary ?? null}
        reasons={activePair?.reasons}
        onConfirmMerge={handleConfirmMerge}
      />
    </div>
  );
}
