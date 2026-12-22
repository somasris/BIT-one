import { useState } from 'react';
import { Lock, Trash2 } from 'lucide-react';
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
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import {
  useCalendarEventQuery,
  useDeleteCalendarEventMutation,
  useUpdateCalendarEventMutation,
} from '../hooks';

export interface CalendarEventDetailPageProps {
  workspaceId: string;
  eventId: string;
  onNavigate: (path: string) => void;
}

export function CalendarEventDetailPage({
  workspaceId,
  eventId,
  onNavigate,
}: CalendarEventDetailPageProps) {
  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const eventQuery = useCalendarEventQuery(workspaceId, eventId);
  const updateMutation = useUpdateCalendarEventMutation(workspaceId, eventId);
  const deleteMutation = useDeleteCalendarEventMutation(workspaceId);

  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [saveError, setSaveError] = useState<string | null>(null);

  if (eventQuery.isLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  if (eventQuery.isError || !eventQuery.data) {
    return (
      <ErrorState
        message={getErrorMessage(eventQuery.error, 'Calendar event not found.')}
        onRetry={() => void eventQuery.refetch()}
      />
    );
  }

  const event = eventQuery.data;
  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  const startEdit = () => {
    setTitle(event.title);
    setDescription(event.description ?? '');
    setVisibility(event.visibility === 'private' ? 'private' : 'public');
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    try {
      await updateMutation.mutateAsync({
        title,
        description: description || null,
        visibility,
      });
      setEditing(false);
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Failed to update event.'));
    }
  };

  const handleDelete = async () => {
    await deleteMutation.mutateAsync(event.id);
    onNavigate(`/workspaces/${workspaceId}/calendar`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={event.title}
        description={event.description || 'No description provided.'}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Calendar', onClick: () => onNavigate(`/workspaces/${workspaceId}/calendar`) },
          { label: event.title },
        ]}
        actions={
          <div className="flex items-center gap-2">
            {event.canEdit ? (
              <Button size="sm" variant="secondary" onClick={startEdit}>
                Edit Event
              </Button>
            ) : null}
            {event.canDelete ? (
              <Button
                size="sm"
                variant="danger"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </Button>
            ) : null}
          </div>
        }
      />

      {editing ? (
        <Card>
          <CardHeader>
            <CardTitle>Edit Event</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
              {saveError ? <ErrorState message={saveError} /> : null}
              <div>
                <FieldLabel>Title</FieldLabel>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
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
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </Select>
              </div>
              <div>
                <FieldLabel>Description</FieldLabel>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="mt-1"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={updateMutation.isPending}>
                  Save Changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Event Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge variant="info">{event.scopeType}</Badge>
              <Badge variant={event.visibility === 'private' ? 'warning' : 'neutral'}>
                {event.visibility === 'private' ? (
                  <span className="inline-flex items-center gap-1">
                    <Lock className="h-3 w-3" /> Private
                  </span>
                ) : (
                  'Public'
                )}
              </Badge>
              {event.isAllDay ? <Badge variant="success">All Day</Badge> : null}
            </div>
            {event.project ? (
              <p>
                <strong>Project:</strong>{' '}
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(`/workspaces/${workspaceId}/projects/${event.project!.id}`)
                  }
                  className="text-[var(--brand-primary)] hover:underline cursor-pointer"
                >
                  {event.project.name}
                </button>
              </p>
            ) : null}
            {event.isAllDay ? (
              <p>
                <strong>Dates (Half-Open):</strong> {event.allDayStartDate} to{' '}
                {event.allDayEndDate}
              </p>
            ) : (
              <p>
                <strong>Time:</strong> {event.startAt} – {event.endAt}
              </p>
            )}
            {event.owner ? (
              <p>
                <strong>Owner:</strong> {event.owner.displayName}
              </p>
            ) : null}
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Calendar Event"
        description="This permanently removes this custom event. Linked tasks and milestones are not affected."
        confirmLabel="Delete Event"
        variant="danger"
        loading={deleteMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
