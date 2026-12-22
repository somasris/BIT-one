import { useEffect, useState } from 'react';
import {
  addDaysToIsoDate,
  AVAILABILITY_DAY_LABELS,
  AVAILABILITY_DAYS_OF_WEEK,
  AVAILABILITY_EXCEPTION_KINDS,
} from '@bitone/shared';
import type { AvailabilityDayStatus, AvailabilityExceptionDto } from '@bitone/types';
import { Clock, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  ErrorState,
  FieldLabel,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useHasPermission } from '../../rbac/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import {
  useCreateAvailabilityExceptionMutation,
  useDeleteAvailabilityExceptionMutation,
  useMyAvailabilityQuery,
  useReplaceWeeklyScheduleMutation,
  useUpdateAvailabilityExceptionMutation,
} from '../hooks';

export interface MyAvailabilityPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

interface EditableSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

const STATUS_BADGE: Record<AvailabilityDayStatus, 'success' | 'danger' | 'warning' | 'neutral'> = {
  available: 'success',
  unavailable: 'danger',
  limited: 'warning',
  unknown: 'neutral',
};

export function MyAvailabilityPage({ workspaceId, onNavigate }: MyAvailabilityPageProps) {
  const today = new Date().toISOString().slice(0, 10);
  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const availQuery = useMyAvailabilityQuery(workspaceId, {
    from: today,
    to: addDaysToIsoDate(today, 13),
  });
  const canManage = useHasPermission('availability:manage_own', 'workspace', workspaceId);

  const saveScheduleMutation = useReplaceWeeklyScheduleMutation(workspaceId);
  const createExMutation = useCreateAvailabilityExceptionMutation(workspaceId);
  const updateExMutation = useUpdateAvailabilityExceptionMutation(workspaceId);
  const deleteExMutation = useDeleteAvailabilityExceptionMutation(workspaceId);

  const [slots, setSlots] = useState<EditableSlot[]>([]);
  const [scheduleSaved, setScheduleSaved] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  // Exception form state
  const [showExForm, setShowExForm] = useState(false);
  const [editingEx, setEditingEx] = useState<AvailabilityExceptionDto | null>(null);
  const [exKind, setExKind] = useState<'unavailable' | 'available' | 'limited'>('unavailable');
  const [exIsAllDay, setExIsAllDay] = useState(true);
  const [exStartDate, setExStartDate] = useState(today);
  const [exEndDateInclusive, setExEndDateInclusive] = useState(today);
  const [exStartAt, setExStartAt] = useState(`${today}T09:00`);
  const [exEndAt, setExEndAt] = useState(`${today}T12:00`);
  const [exReason, setExReason] = useState('');
  const [exPrivate, setExPrivate] = useState(true);
  const [exError, setExError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!availQuery.data) return;
    setSlots(
      availQuery.data.scheduleSlots.map((s) => ({
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
      })),
    );
  }, [availQuery.data]);

  if (availQuery.isLoading) {
    return <LoadingSkeleton rows={5} />;
  }

  if (availQuery.isError || !availQuery.data) {
    return (
      <ErrorState
        message={getErrorMessage(availQuery.error, 'Failed to load availability.')}
        onRetry={() => void availQuery.refetch()}
      />
    );
  }

  const avail = availQuery.data;
  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  const addSlot = (dayOfWeek: number) => {
    setSlots((prev) => [...prev, { dayOfWeek, startTime: '09:00', endTime: '17:00' }]);
    setScheduleSaved(false);
  };

  const updateSlot = (index: number, patch: Partial<EditableSlot>) => {
    setSlots((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
    setScheduleSaved(false);
  };

  const removeSlot = (index: number) => {
    setSlots((prev) => prev.filter((_, i) => i !== index));
    setScheduleSaved(false);
  };

  const handleSaveSchedule = async () => {
    setScheduleError(null);
    setScheduleSaved(false);
    try {
      await saveScheduleMutation.mutateAsync({ slots });
      setScheduleSaved(true);
    } catch (err) {
      setScheduleError(getErrorMessage(err, 'Failed to save weekly schedule.'));
    }
  };

  const openCreateException = () => {
    setEditingEx(null);
    setExKind('unavailable');
    setExIsAllDay(true);
    setExStartDate(today);
    setExEndDateInclusive(today);
    setExReason('');
    setExPrivate(true);
    setExError(null);
    setShowExForm(true);
  };

  const openEditException = (ex: AvailabilityExceptionDto) => {
    setEditingEx(ex);
    setExKind(ex.kind as 'unavailable' | 'available' | 'limited');
    setExIsAllDay(ex.isAllDay);
    if (ex.isAllDay && ex.allDayStartDate && ex.allDayEndDate) {
      setExStartDate(ex.allDayStartDate);
      setExEndDateInclusive(addDaysToIsoDate(ex.allDayEndDate, -1));
    }
    setExReason(ex.reason ?? '');
    setExPrivate(ex.isReasonPrivate);
    setExError(null);
    setShowExForm(true);
  };

  const handleSubmitException = async (e: React.FormEvent) => {
    e.preventDefault();
    setExError(null);
    try {
      const payload = {
        kind: exKind,
        isAllDay: exIsAllDay,
        allDayStartDate: exIsAllDay ? exStartDate : null,
        allDayEndDate: exIsAllDay ? addDaysToIsoDate(exEndDateInclusive, 1) : null,
        startAt: exIsAllDay ? null : new Date(exStartAt).toISOString(),
        endAt: exIsAllDay ? null : new Date(exEndAt).toISOString(),
        reason: exReason.trim() || null,
        isReasonPrivate: exPrivate,
      };
      if (editingEx) {
        await updateExMutation.mutateAsync({ exceptionId: editingEx.id, input: payload });
      } else {
        await createExMutation.mutateAsync(payload);
      }
      setShowExForm(false);
    } catch (err) {
      setExError(getErrorMessage(err, 'Failed to save availability exception.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Availability"
        description={`Configure your weekly working schedule and date-specific exceptions (${avail.timezone}).`}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'My Availability' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Clock className="h-3.5 w-3.5" />}
              onClick={() => onNavigate(`/workspaces/${workspaceId}/availability/calendar`)}
            >
              Team Availability
            </Button>
            {canManage ? (
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={openCreateException}
              >
                Add Exception
              </Button>
            ) : null}
          </div>
        }
      />

      {!avail.hasConfiguredSchedule ? (
        <Card>
          <CardContent className="py-3 text-xs text-[var(--text-secondary)]">
            Your weekly schedule is not configured yet. Days without exceptions appear as{' '}
            <strong>Unknown</strong> until you save your working hours.
          </CardContent>
        </Card>
      ) : null}

      {showExForm ? (
        <Card>
          <CardHeader>
            <CardTitle>{editingEx ? 'Edit Availability Exception' : 'Add Availability Exception'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSubmitException(e)} className="space-y-4">
              {exError ? <ErrorState message={exError} /> : null}
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <FieldLabel>Type</FieldLabel>
                  <Select
                    value={exKind}
                    onChange={(e) =>
                      setExKind(e.target.value as 'unavailable' | 'available' | 'limited')
                    }
                    className="mt-1"
                  >
                    {AVAILABILITY_EXCEPTION_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k.charAt(0).toUpperCase() + k.slice(1)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="flex items-end gap-4 pb-2">
                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={exIsAllDay}
                      onChange={(e) => setExIsAllDay(e.target.checked)}
                    />
                    All-day
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={exPrivate}
                      onChange={(e) => setExPrivate(e.target.checked)}
                    />
                    Keep reason private
                  </label>
                </div>
              </div>

              {exIsAllDay ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <FieldLabel>Start Date</FieldLabel>
                    <Input
                      type="date"
                      value={exStartDate}
                      onChange={(e) => setExStartDate(e.target.value)}
                      required
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <FieldLabel>End Date (Inclusive)</FieldLabel>
                    <Input
                      type="date"
                      value={exEndDateInclusive}
                      onChange={(e) => setExEndDateInclusive(e.target.value)}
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
                      value={exStartAt}
                      onChange={(e) => setExStartAt(e.target.value)}
                      required
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <FieldLabel>End Time</FieldLabel>
                    <Input
                      type="datetime-local"
                      value={exEndAt}
                      onChange={(e) => setExEndAt(e.target.value)}
                      required
                      className="mt-1"
                    />
                  </div>
                </div>
              )}

              <div>
                <FieldLabel>Reason / Notes (Optional)</FieldLabel>
                <Textarea
                  value={exReason}
                  onChange={(e) => setExReason(e.target.value)}
                  rows={2}
                  placeholder="Optional reason (redacted to others if marked private)..."
                  className="mt-1"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowExForm(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  loading={createExMutation.isPending || updateExMutation.isPending}
                >
                  {editingEx ? 'Save Changes' : 'Create Exception'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Weekly Schedule Editor */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Weekly Working Schedule</CardTitle>
          {canManage ? (
            <Button
              size="sm"
              loading={saveScheduleMutation.isPending}
              onClick={() => void handleSaveSchedule()}
            >
              Save Schedule
            </Button>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-3">
          {scheduleError ? <ErrorState message={scheduleError} /> : null}
          {scheduleSaved ? (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Weekly schedule saved. Historical exceptions remain preserved.
            </p>
          ) : null}
          {AVAILABILITY_DAYS_OF_WEEK.map((day) => {
            const daySlots = slots
              .map((s, idx) => ({ ...s, idx }))
              .filter((s) => s.dayOfWeek === day);
            return (
              <div
                key={day}
                className="flex flex-col gap-2 rounded-lg border border-[var(--border-subtle)] p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="w-28 text-xs font-semibold text-[var(--text-primary)]">
                  {AVAILABILITY_DAY_LABELS[day]}
                </div>
                <div className="flex-1 space-y-2">
                  {daySlots.length === 0 ? (
                    <span className="text-xs text-[var(--text-muted)]">No working hours</span>
                  ) : (
                    daySlots.map((s) => (
                      <div key={s.idx} className="flex items-center gap-2">
                        <Input
                          type="time"
                          value={s.startTime}
                          onChange={(e) => updateSlot(s.idx, { startTime: e.target.value })}
                          className="w-32"
                        />
                        <span className="text-xs text-[var(--text-muted)]">to</span>
                        <Input
                          type="time"
                          value={s.endTime}
                          onChange={(e) => updateSlot(s.idx, { endTime: e.target.value })}
                          className="w-32"
                        />
                        {canManage ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => removeSlot(s.idx)}
                            aria-label="Remove slot"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>
                {canManage ? (
                  <Button size="sm" variant="secondary" onClick={() => addSlot(day)}>
                    + Slot
                  </Button>
                ) : null}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Upcoming 14-Day Availability & Exceptions */}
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
                <div>
                  <span className="font-semibold">{d.date}</span>{' '}
                  <span className="text-[var(--text-muted)]">
                    ({AVAILABILITY_DAY_LABELS[d.dayOfWeek].slice(0, 3)})
                  </span>
                </div>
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
                  className="flex items-start justify-between gap-2 rounded-md border border-[var(--border-subtle)] p-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Badge variant={ex.kind === 'unavailable' ? 'danger' : 'warning'}>
                        {ex.kind}
                      </Badge>
                      <span className="font-medium">
                        {ex.isAllDay
                          ? `${ex.allDayStartDate} → ${ex.allDayEndDate} (excl.)`
                          : `${ex.startAt?.slice(0, 16)} → ${ex.endAt?.slice(0, 16)}`}
                      </span>
                    </div>
                    {ex.reason ? (
                      <p className="text-[var(--text-secondary)]">{ex.reason}</p>
                    ) : null}
                  </div>
                  {canManage ? (
                    <div className="flex items-center gap-1">
                      <Button size="sm" variant="ghost" onClick={() => openEditException(ex)}>
                        Edit
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setDeleteId(ex.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete Availability Exception"
        description="Remove this availability exception? Your recurring weekly schedule will apply for those dates."
        confirmLabel="Delete"
        variant="danger"
        loading={deleteExMutation.isPending}
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) {
            void deleteExMutation.mutateAsync(deleteId).then(() => setDeleteId(null));
          }
        }}
      />
    </div>
  );
}
