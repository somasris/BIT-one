import { useMemo, useState } from 'react';
import {
  addDaysToIsoDate,
  CALENDAR_ITEM_KINDS,
} from '@bitone/shared';
import type { CalendarItemDto, CalendarItemKind, CalendarScopeFilter } from '@bitone/types';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Lock,
  Plus,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  FieldLabel,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useProjectsQuery } from '../../projects/hooks';
import { useHasPermission } from '../../rbac/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import {
  useCalendarFeedQuery,
  useCreateCalendarEventMutation,
  useUpcomingDeadlinesQuery,
} from '../hooks';

export interface CalendarPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

type ViewMode = 'month' | 'week' | 'day';

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function getMonthBounds(anchor: string): { from: string; to: string; label: string } {
  const [y, m] = anchor.split('-').map(Number);
  const first = new Date(Date.UTC(y!, m! - 1, 1));
  const last = new Date(Date.UTC(y!, m!, 0));
  return {
    from: toIsoDate(first),
    to: toIsoDate(last),
    label: first.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
  };
}

function getWeekBounds(anchor: string): { from: string; to: string; label: string } {
  const [y, m, d] = anchor.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  const day = dt.getUTCDay();
  const from = addDaysToIsoDate(anchor, -day);
  const to = addDaysToIsoDate(from, 6);
  return { from, to, label: `${from} – ${to}` };
}

function itemOccursOnDate(item: CalendarItemDto, dateStr: string): boolean {
  const start = item.startDate ?? '';
  if (!start) return false;
  if (item.kind === 'event' && item.isAllDay) {
    // Half-open [startDate, endDate)
    const end = item.endDate ?? addDaysToIsoDate(start, 1);
    return dateStr >= start && dateStr < end;
  }
  const end = item.endDate ?? start;
  return dateStr >= start && dateStr <= end;
}

const KIND_BADGE: Record<CalendarItemKind, 'info' | 'warning' | 'success'> = {
  milestone: 'warning',
  task: 'info',
  event: 'success',
};

export function CalendarPage({ workspaceId, onNavigate }: CalendarPageProps) {
  const today = toIsoDate(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [anchorDate, setAnchorDate] = useState<string>(today);
  const [scope, setScope] = useState<CalendarScopeFilter>('workspace');
  const [projectId, setProjectId] = useState<string>('');
  const [kindFilter, setKindFilter] = useState<string>('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create event form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventScope, setEventScope] = useState<'workspace' | 'project'>('workspace');
  const [eventProjectId, setEventProjectId] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [isAllDay, setIsAllDay] = useState(true);
  const [allDayStart, setAllDayStart] = useState(today);
  const [allDayEndInclusive, setAllDayEndInclusive] = useState(today);
  const [startAtLocal, setStartAtLocal] = useState(`${today}T09:00`);
  const [endAtLocal, setEndAtLocal] = useState(`${today}T10:00`);
  const [formError, setFormError] = useState<string | null>(null);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const projectsQuery = useProjectsQuery(workspaceId, { limit: 100 });
  const canCreateEvent = useHasPermission('calendar:create', 'workspace', workspaceId);
  const createEventMutation = useCreateCalendarEventMutation(workspaceId);

  const bounds = useMemo(() => {
    if (viewMode === 'month') return getMonthBounds(anchorDate);
    if (viewMode === 'week') return getWeekBounds(anchorDate);
    return { from: anchorDate, to: anchorDate, label: anchorDate };
  }, [anchorDate, viewMode]);

  const feedQuery = useCalendarFeedQuery(workspaceId, {
    from: bounds.from,
    to: bounds.to,
    scope,
    projectId: projectId || undefined,
    kinds: kindFilter ? [kindFilter as CalendarItemKind] : undefined,
    includeArchived: false,
  });

  const upcomingQuery = useUpcomingDeadlinesQuery(workspaceId, {
    days: 14,
    limit: 8,
    includeOverdue: true,
    projectId: projectId || undefined,
  });

  const handleStep = (dir: -1 | 1) => {
    if (viewMode === 'day') {
      setAnchorDate(addDaysToIsoDate(anchorDate, dir));
    } else if (viewMode === 'week') {
      setAnchorDate(addDaysToIsoDate(anchorDate, dir * 7));
    } else {
      const [y, m] = anchorDate.split('-').map(Number);
      const next = new Date(Date.UTC(y!, m! - 1 + dir, 1));
      setAnchorDate(toIsoDate(next));
    }
  };

  const handleItemClick = (item: CalendarItemDto) => {
    if (item.kind === 'milestone') {
      onNavigate(`/workspaces/${workspaceId}/milestones/${item.id}`);
    } else if (item.kind === 'task') {
      onNavigate(`/workspaces/${workspaceId}/tasks/${item.id}`);
    } else {
      onNavigate(`/workspaces/${workspaceId}/calendar/events/${item.id}`);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      await createEventMutation.mutateAsync({
        title,
        description: description || null,
        scopeType: eventScope,
        projectId: eventScope === 'project' ? eventProjectId : null,
        visibility,
        isAllDay,
        allDayStartDate: isAllDay ? allDayStart : null,
        allDayEndDate: isAllDay ? addDaysToIsoDate(allDayEndInclusive, 1) : null,
        startAt: isAllDay ? null : new Date(startAtLocal).toISOString(),
        endAt: isAllDay ? null : new Date(endAtLocal).toISOString(),
      });
      setTitle('');
      setDescription('');
      setShowCreateForm(false);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to create calendar event.'));
    }
  };

  const daysInView = useMemo(() => {
    const list: string[] = [];
    let cur = bounds.from;
    while (cur <= bounds.to) {
      list.push(cur);
      cur = addDaysToIsoDate(cur, 1);
    }
    return list;
  }, [bounds.from, bounds.to]);

  const workspaceName = wsQuery.data?.name ?? 'Workspace';
  const projects = projectsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar"
        description={`Unified schedule for tasks, milestones, and events (${feedQuery.data?.timezone ?? 'UTC'}).`}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Calendar' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Flag className="h-3.5 w-3.5" />}
              onClick={() => onNavigate(`/workspaces/${workspaceId}/milestones`)}
            >
              Milestones
            </Button>
            {canCreateEvent ? (
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setShowCreateForm((v) => !v)}
              >
                {showCreateForm ? 'Close Form' : 'New Event'}
              </Button>
            ) : null}
          </div>
        }
      />

      {showCreateForm ? (
        <Card>
          <CardHeader>
            <CardTitle>Create Calendar Event</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleCreateEvent(e)} className="space-y-4">
              {formError ? <ErrorState message={formError} /> : null}
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <FieldLabel>Event Title</FieldLabel>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    placeholder="Sprint Review"
                    className="mt-1"
                  />
                </div>
                <div>
                  <FieldLabel>Visibility</FieldLabel>
                  <Select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                    className="mt-1"
                  >
                    <option value="public">Public (Workspace / Project)</option>
                    <option value="private">Private (Only Me)</option>
                  </Select>
                </div>
                <div>
                  <FieldLabel>Scope</FieldLabel>
                  <Select
                    value={eventScope}
                    onChange={(e) => setEventScope(e.target.value as 'workspace' | 'project')}
                    className="mt-1"
                  >
                    <option value="workspace">Workspace-wide</option>
                    <option value="project">Project-scoped</option>
                  </Select>
                </div>
                {eventScope === 'project' ? (
                  <div>
                    <FieldLabel>Project</FieldLabel>
                    <Select
                      value={eventProjectId}
                      onChange={(e) => setEventProjectId(e.target.value)}
                      required
                      className="mt-1"
                    >
                      <option value="">Select project...</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                ) : null}
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={isAllDay}
                  onChange={(e) => setIsAllDay(e.target.checked)}
                />
                All-day event
              </label>

              {isAllDay ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <FieldLabel>Start Date</FieldLabel>
                    <Input
                      type="date"
                      value={allDayStart}
                      onChange={(e) => setAllDayStart(e.target.value)}
                      required
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <FieldLabel>End Date (Inclusive)</FieldLabel>
                    <Input
                      type="date"
                      value={allDayEndInclusive}
                      onChange={(e) => setAllDayEndInclusive(e.target.value)}
                      required
                      className="mt-1"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <FieldLabel>Start Time</FieldLabel>
                    <Input
                      type="datetime-local"
                      value={startAtLocal}
                      onChange={(e) => setStartAtLocal(e.target.value)}
                      required
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <FieldLabel>End Time</FieldLabel>
                    <Input
                      type="datetime-local"
                      value={endAtLocal}
                      onChange={(e) => setEndAtLocal(e.target.value)}
                      required
                      className="mt-1"
                    />
                  </div>
                </div>
              )}

              <div>
                <FieldLabel>Description</FieldLabel>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Optional agenda or notes..."
                  className="mt-1"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowCreateForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={createEventMutation.isPending}>
                  Create Event
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Controls */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => handleStep(-1)} aria-label="Previous">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setAnchorDate(today)}>
              Today
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleStep(1)} aria-label="Next">
              <ChevronRight className="h-4 w-4" />
            </Button>
            <span className="ml-2 text-sm font-semibold text-[var(--text-primary)]">
              {bounds.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={scope} onChange={(e) => setScope(e.target.value as CalendarScopeFilter)}>
              <option value="workspace">Workspace Calendar</option>
              <option value="me">My Calendar</option>
            </Select>
            <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
              <option value="">All Types</option>
              {CALENDAR_ITEM_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k.charAt(0).toUpperCase() + k.slice(1)}s
                </option>
              ))}
            </Select>
            <div className="flex rounded-lg border border-[var(--border-subtle)] p-0.5">
              {(['month', 'week', 'day'] as const).map((m) => (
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

      <div className="grid gap-6 lg:grid-cols-4">
        <div className="lg:col-span-3">
          {feedQuery.isLoading ? (
            <LoadingSkeleton rows={6} />
          ) : feedQuery.isError ? (
            <ErrorState
              message={getErrorMessage(feedQuery.error, 'Failed to load calendar.')}
              onRetry={() => void feedQuery.refetch()}
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {daysInView.map((day) => {
                const dayItems = (feedQuery.data?.items ?? []).filter((item) =>
                  itemOccursOnDate(item, day),
                );
                if (viewMode === 'month' && dayItems.length === 0 && day !== today) {
                  return null;
                }
                return (
                  <Card
                    key={day}
                    className={day === today ? 'border-[var(--brand-primary)]' : undefined}
                  >
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center justify-between text-xs">
                        <span>{day}</span>
                        {day === today ? <Badge variant="info">Today</Badge> : null}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {dayItems.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)]">No scheduled items.</p>
                      ) : (
                        dayItems.map((item) => (
                          <button
                            key={`${item.kind}-${item.id}`}
                            type="button"
                            onClick={() => handleItemClick(item)}
                            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <Badge variant={KIND_BADGE[item.kind]}>{item.kind}</Badge>
                              {item.isOverdue ? <Badge variant="danger">Overdue</Badge> : null}
                              {item.visibility === 'private' ? (
                                <Lock className="h-3 w-3 text-[var(--text-muted)]" />
                              ) : null}
                            </div>
                            <p className="mt-1 truncate text-xs font-semibold text-[var(--text-primary)]">
                              {item.title}
                            </p>
                            {item.projectName ? (
                              <p className="truncate text-[11px] text-[var(--text-muted)]">
                                {item.projectName}
                              </p>
                            ) : null}
                          </button>
                        ))
                      )}
                    </CardContent>
                  </Card>
                );
              })}
              {daysInView.every(
                (d) =>
                  d !== today &&
                  (feedQuery.data?.items ?? []).filter((i) => itemOccursOnDate(i, d)).length === 0,
              ) && (feedQuery.data?.items ?? []).length === 0 ? (
                <div className="col-span-full">
                  <EmptyState
                    icon={<CalendarIcon className="h-8 w-8" />}
                    title="No items in this period"
                    description="Try switching dates, clearing filters, or creating a new calendar event."
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Upcoming Deadlines */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4" />
              Upcoming Deadlines
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcomingQuery.isLoading ? (
              <LoadingSkeleton rows={3} />
            ) : (upcomingQuery.data?.items ?? []).length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No upcoming deadlines.</p>
            ) : (
              (upcomingQuery.data?.items ?? []).map((item) => (
                <button
                  key={`up-${item.kind}-${item.id}`}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] p-2.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={KIND_BADGE[item.kind]}>{item.kind}</Badge>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {item.endDate ?? item.startDate}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-medium text-[var(--text-primary)]">
                    {item.title}
                  </p>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
