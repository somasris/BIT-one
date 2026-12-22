import { addDaysToIsoDate, AVAILABILITY_DAY_LABELS } from '@bitone/shared';
import type { AvailabilityDayStatus } from '@bitone/types';
import { Lock } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useMemberAvailabilityQuery } from '../hooks';

export interface MemberAvailabilityPageProps {
  workspaceId: string;
  membershipId: string;
  onNavigate: (path: string) => void;
}

const STATUS_BADGE: Record<AvailabilityDayStatus, 'success' | 'danger' | 'warning' | 'neutral'> = {
  available: 'success',
  unavailable: 'danger',
  limited: 'warning',
  unknown: 'neutral',
};

export function MemberAvailabilityPage({
  workspaceId,
  membershipId,
  onNavigate,
}: MemberAvailabilityPageProps) {
  const today = new Date().toISOString().slice(0, 10);
  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const availQuery = useMemberAvailabilityQuery(workspaceId, membershipId, {
    from: today,
    to: addDaysToIsoDate(today, 13),
  });

  if (availQuery.isLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  if (availQuery.isError || !availQuery.data) {
    return (
      <ErrorState
        message={getErrorMessage(availQuery.error, 'Member availability unavailable.')}
        onRetry={() => void availQuery.refetch()}
      />
    );
  }

  const avail = availQuery.data;
  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${avail.displayName} — Availability`}
        description={`${avail.jobTitle ?? 'Member'} · Timezone: ${avail.timezone}`}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          {
            label: avail.displayName,
            onClick: () => onNavigate(`/workspaces/${workspaceId}/people/${membershipId}`),
          },
          { label: 'Availability' },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Upcoming 14 Days</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {avail.days.map((d) => (
              <div
                key={d.date}
                className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] px-3 py-2 text-xs"
              >
                <span>
                  <strong>{d.date}</strong> ({AVAILABILITY_DAY_LABELS[d.dayOfWeek].slice(0, 3)})
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[var(--text-muted)]">
                    {d.slots.map((s) => `${s.startTime}-${s.endTime}`).join(', ') || '—'}
                  </span>
                  <Badge variant={STATUS_BADGE[d.status]}>{d.status}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">
              Upcoming Exceptions ({avail.upcomingExceptions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {avail.upcomingExceptions.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No upcoming exceptions.</p>
            ) : (
              avail.upcomingExceptions.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-md border border-[var(--border-subtle)] p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant={ex.kind === 'unavailable' ? 'danger' : 'warning'}>
                      {ex.kind}
                    </Badge>
                    <span className="font-medium">
                      {ex.isAllDay
                        ? `${ex.allDayStartDate} → ${ex.allDayEndDate}`
                        : `${ex.startAt?.slice(0, 16)} → ${ex.endAt?.slice(0, 16)}`}
                    </span>
                  </div>
                  {ex.isReasonRedacted ? (
                    <p className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                      <Lock className="h-3 w-3" /> Reason is private
                    </p>
                  ) : ex.reason ? (
                    <p className="text-[var(--text-secondary)]">{ex.reason}</p>
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
