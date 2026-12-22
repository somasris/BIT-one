import { useState } from 'react';
import { MILESTONE_STATUSES } from '@bitone/shared';
import {
  Button,
  Card,
  CardContent,
  ErrorState,
  FieldLabel,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useProjectDetailQuery, useProjectMembersQuery } from '../../projects/hooks';
import { useCreateMilestoneMutation } from '../hooks';

export interface CreateMilestonePageProps {
  workspaceId: string;
  projectId: string;
  onNavigate: (path: string) => void;
}

export function CreateMilestonePage({
  workspaceId,
  projectId,
  onNavigate,
}: CreateMilestonePageProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<(typeof MILESTONE_STATUSES)[number]>('planned');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [ownerMembershipId, setOwnerMembershipId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const projectQuery = useProjectDetailQuery(workspaceId, projectId);
  const membersQuery = useProjectMembersQuery(workspaceId, projectId, {
    status: 'active',
    limit: 100,
  });
  const createMutation = useCreateMilestoneMutation(workspaceId, projectId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await createMutation.mutateAsync({
        title,
        description: description || null,
        status,
        startDate: startDate || null,
        targetDate: targetDate || null,
        ownerMembershipId: ownerMembershipId || null,
      });
      onNavigate(`/workspaces/${workspaceId}/milestones/${created.id}`);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create milestone.'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="New Milestone"
        description={`Create a milestone in ${projectQuery.data?.project.name ?? 'Project'}.`}
        breadcrumbs={[
          {
            label: projectQuery.data?.project.name ?? 'Project',
            onClick: () => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}`),
          },
          {
            label: 'Timeline',
            onClick: () =>
              onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/timeline`),
          },
          { label: 'New Milestone' },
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
                placeholder="Beta Release"
                className="mt-1"
              />
            </div>
            <div>
              <FieldLabel>Description</FieldLabel>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Milestone goals and deliverables..."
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
                <FieldLabel>Owner (Optional)</FieldLabel>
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
                onClick={() =>
                  onNavigate(`/workspaces/${workspaceId}/projects/${projectId}/timeline`)
                }
              >
                Cancel
              </Button>
              <Button type="submit" loading={createMutation.isPending}>
                Create Milestone
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
