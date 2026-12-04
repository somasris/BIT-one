import { useEffect, useState, type FormEvent } from 'react';
import {
  Button,
  ErrorState,
  FieldLabel,
  FormSection,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useResponsibilityDetailQuery, useUpdateResponsibilityMutation } from '../hooks';

export interface EditResponsibilityPageProps {
  workspaceId: string;
  responsibilityId: string;
  onNavigate: (path: string) => void;
}

export function EditResponsibilityPage({
  workspaceId,
  responsibilityId,
  onNavigate,
}: EditResponsibilityPageProps) {
  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const detailQuery = useResponsibilityDetailQuery(workspaceId, responsibilityId);
  const updateMutation = useUpdateResponsibilityMutation(workspaceId, responsibilityId);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<
    'functional' | 'operational' | 'coordination' | 'governance' | 'other'
  >('operational');
  const [typeLabel, setTypeLabel] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [allowMultipleAssignees, setAllowMultipleAssignees] = useState(true);
  const [description, setDescription] = useState('');

  useEffect(() => {
    const resp = detailQuery.data?.responsibility;
    if (resp) {
      setName(resp.name);
      setCategory(
        resp.category as 'functional' | 'operational' | 'coordination' | 'governance' | 'other',
      );
      setTypeLabel(resp.typeLabel ?? '');
      setStatus(resp.status === 'inactive' ? 'inactive' : 'active');
      setAllowMultipleAssignees(resp.allowMultipleAssignees);
      setDescription(resp.description ?? '');
    }
  }, [detailQuery.data]);

  if (detailQuery.isLoading) {
    return <LoadingState label="Loading responsibility..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Could not load responsibility"
        message={getErrorMessage(detailQuery.error)}
      />
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await updateMutation.mutateAsync({
      name: name.trim(),
      category,
      typeLabel: typeLabel.trim() || null,
      status,
      allowMultipleAssignees,
      description: description.trim() || null,
    });
    onNavigate(`/workspaces/${workspaceId}/responsibilities/${responsibilityId}`);
  };

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Edit Responsibility"
        description={`Update configuration for ${detailQuery.data.responsibility.name}.`}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          {
            label: 'Responsibilities',
            onClick: () => onNavigate(`/workspaces/${workspaceId}/responsibilities`),
          },
          {
            label: detailQuery.data.responsibility.name,
            onClick: () =>
              onNavigate(`/workspaces/${workspaceId}/responsibilities/${responsibilityId}`),
          },
          { label: 'Edit' },
        ]}
      />

      <FormSection title="Responsibility Settings">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <FieldLabel htmlFor="edit-resp-name" required>
              Name
            </FieldLabel>
            <Input
              id="edit-resp-name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="edit-resp-category">Category</FieldLabel>
              <Select
                id="edit-resp-category"
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as
                      | 'functional'
                      | 'operational'
                      | 'coordination'
                      | 'governance'
                      | 'other',
                  )
                }
                className="mt-1.5"
              >
                <option value="functional">Functional</option>
                <option value="operational">Operational</option>
                <option value="coordination">Coordination</option>
                <option value="governance">Governance</option>
                <option value="other">Other</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="edit-resp-type">Type Label</FieldLabel>
              <Input
                id="edit-resp-type"
                type="text"
                maxLength={60}
                value={typeLabel}
                onChange={(e) => setTypeLabel(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <FieldLabel htmlFor="edit-resp-status">Status</FieldLabel>
              <Select
                id="edit-resp-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
                className="mt-1.5"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={allowMultipleAssignees}
              onChange={(e) => setAllowMultipleAssignees(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--brand-primary)]"
            />
            <span>Allow multiple assignees</span>
          </label>

          <div>
            <FieldLabel htmlFor="edit-resp-description">Description</FieldLabel>
            <Textarea
              id="edit-resp-description"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5"
            />
          </div>

          {updateMutation.isError && (
            <p className="text-sm text-[var(--status-danger-fg)]" role="alert">
              {getErrorMessage(updateMutation.error)}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() =>
                onNavigate(`/workspaces/${workspaceId}/responsibilities/${responsibilityId}`)
              }
            >
              Cancel
            </Button>
            <Button type="submit" loading={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </FormSection>
    </div>
  );
}
