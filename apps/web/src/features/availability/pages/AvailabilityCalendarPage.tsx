import { useMemo, useState } from 'react';
import { addDaysToIsoDate, AVAILABILITY_DAY_STATUSES } from '@bitone/shared';
import type { AvailabilityDayStatus } from '@bitone/types';
import { ChevronLeft, ChevronRight, Users } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useGroupsDirectoryQuery } from '../../people-groups/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useWorkspaceAvailabilityCalendarQuery } from '../hooks';

export interface AvailabilityCalendarPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

const STATUS_BADGE: Record<AvailabilityDayStatus, 'success' | 'danger' | 'warning' | 'neutral'> = {
  available: 'success',
  unavailable: 'danger',
  limited: 'warning',
  unknown: 'neutral',
};

export function AvailabilityCalendarPage({
  workspaceId,
  onNavigate,
}: AvailabilityCalendarPageProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const [anchorDate, setAnchorDate] = useState(today);
  const [groupId, setGroupId] = useState('');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState('');

  const from = anchorDate;
  const to = viewMode === 'week' ? addDaysToIsoDate(anchorDate, 6) : anchorDate;

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const groupsQuery = useGroupsDirectoryQuery(workspaceId, { limit: 100 });
  const calQuery = useWorkspaceAvailabilityCalendarQuery(workspaceId, {
    from,
    to,
    groupId: groupId || undefined,
    department: department.trim() || undefined,
    status: (status || undefined) as AvailabilityDayStatus | undefined,
  });

  const days = useMemo(() => {
    const list: string[] = [];
    let cur = from;
    while (cur <= to) {
      list.push(cur);
      cur = addDaysToIsoDate(cur, 1);
    }
    return list;
  }, [from, to]);

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Availability"
        description={`Workspace availability overview (${calQuery.data?.timezone ?? 'UTC'}).`}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Team Availability' },
        ]}
        actions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onNavigate(`/workspaces/${workspaceId}/availability/me`)}
          >
            My Availability
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setAnchorDate(addDaysToIsoDate(anchorDate, viewMode === 'week' ? -7 : -1))
              }
              aria-label="Previous"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setAnchorDate(today)}>
              Today
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setAnchorDate(addDaysToIsoDate(anchorDate, viewMode === 'week' ? 7 : 1))
              }
              aria-label="Next"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <span className="ml-2 text-xs font-semibold">
              {from} {viewMode === 'week' ? `→ ${to}` : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
              <option value="">All Groups</option>
              {(groupsQuery.data?.items ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
            <Input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Filter department..."
              className="w-40"
            />
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All Statuses</option>
              {AVAILABILITY_DAY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <div className="flex rounded-lg border border-[var(--border-subtle)] p-0.5">
              {(['week', 'day'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize cursor-pointer ${
                    viewMode === m
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {calQuery.isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : calQuery.isError ? (
        <ErrorState
          message={getErrorMessage(calQuery.error, 'Failed to load workspace availability.')}
          onRetry={() => void calQuery.refetch()}
        />
      ) : (calQuery.data?.members ?? []).length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" />}
          title="No matching members"
          description="Try clearing filters to view workspace member availability."
        />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto pt-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 pr-4 font-semibold">Member</th>
                  {days.map((d) => (
                    <th key={d} className="px-2 py-2 font-semibold">
                      {d.slice(5)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {calQuery.data!.members.map((m) => (
                  <tr key={m.membershipId} className="border-b border-[var(--border-subtle)]">
                    <td className="py-2.5 pr-4">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            `/workspaces/${workspaceId}/people/${m.membershipId}/availability`,
                          )
                        }
                        className="font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] cursor-pointer"
                      >
                        {m.displayName}
                      </button>
                      {m.department ? (
                        <p className="text-[11px] text-[var(--text-muted)]">{m.department}</p>
                      ) : null}
                    </td>
                    {m.days.map((d) => (
                      <td key={d.date} className="px-2 py-2.5">
                        <Badge variant={STATUS_BADGE[d.status]}>{d.status}</Badge>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
