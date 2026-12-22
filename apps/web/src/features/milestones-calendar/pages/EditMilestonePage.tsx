import { useEffect, useState } from 'react';
import { MILESTONE_STATUSES } from '@bitone/shared';
import {
  Button,
  Card,
  CardContent,
  ErrorState,
  FieldLabel,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useProjectMembersQuery } from '../../projects/hooks';
import { useMilestoneDetailQuery, useUpdateMilestoneMutation } from '../hooks';

export interface EditMilestonePageProps {
  workspaceId: string;
  milestoneId: string;
  onNavigate: (path: string) => void;
}

export function EditMilestonePage({
  workspaceId,
  milestoneId,
  onNavigate,
}: EditMilestonePageProps) {
  const milestoneQuery = useMilestoneDetailQuery(workspaceId, milestoneId);
  const milestone = milestoneQuery.data;
  const membersQuery = useProjectMembersQuery(workspaceId, milestone?.projectId ?? '', {
    status: 'active',
    limit: 100,
  });
  const updateMutation = useUpdateMilestoneMutation(workspaceId, milestoneId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<(typeof MILESTONE_STATUSES)[number]>('planned');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [ownerMembershipId, setOwnerMembershipId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!milestone) return;
    setTitle(milestone.title);
    setDescription(milestone.description ?? '');
    setStatus(milestone.status as (typeof MILESTONE_STATUSES)[number]);
    setStartDate(milestone.startDate ?? '');
    setTargetDate(milestone.targetDate ?? '');
    setOwnerMembershipId(milestone.ownerMembershipId ?? '');
  }, [milestone]);

  if (milestoneQuery.isLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  if (milestoneQuery.isError || !milestone) {
    return (
      <ErrorState
        message={getErrorMessage(milestoneQuery.error, 'Milestone not found.')}
        onRetry={() => void milestoneQuery.refetch()}
      />
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await updateMutation.mutateAsync({
        title,
        description: description || null,
        status,
        startDate: startDate || null,
        targetDate: targetDate || null,
        ownerMembershipId: ownerMembershipId || null,
      });
      onNavigate(`/workspaces/${workspaceId}/milestones/${milestoneId}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update milestone.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Edit ${milestone.title}`}
        breadcrumbs={[
          {
            label: milestone.title,
            onClick: () => onNavigate(`/workspaces/${workspaceId}/milestones/${milestoneId}`),
          },
          { label: 'Edit' },
        ]}
      />

      <Card>
        <CardContent className="pt-4">
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {error ? <ErrorState message={error} /> : null}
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
              <FieldLabel>Description</FieldLabel>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="mt-1"
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <FieldLabel>Status</FieldLabel>
                <Select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as (typeof MILESTONE_STATUSES)[number])
                  }
                  className="mt-1"
                >
                  {MILESTONE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace('_', ' ')}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel>Owner</FieldLabel>
                <Select
                  value={ownerMembershipId}
                  onChange={(e) => setOwnerMembershipId(e.target.value)}
                  className="mt-1"
                >
                  <option value="">Unassigned</option>
                  {(membersQuery.data?.items ?? []).map((m) => (
                    <option key={m.membershipId} value={m.membershipId}>
                      {m.displayName}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel>Start Date</FieldLabel>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <FieldLabel>Target Date</FieldLabel>
                <Input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onNavigate(`/workspaces/${workspaceId}/milestones/${milestoneId}`)}
              >
                Cancel
              </Button>
              <Button type="submit" loading={updateMutation.isPending}>
                Save Milestone
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
