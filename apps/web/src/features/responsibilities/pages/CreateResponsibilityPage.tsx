import { useState, type FormEvent } from 'react';
import {
  Button,
  FieldLabel,
  FormSection,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useGroupsDirectoryQuery } from '../../people-groups/hooks';
import { useProjectsQuery } from '../../projects/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useCreateResponsibilityMutation } from '../hooks';

export interface CreateResponsibilityPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function CreateResponsibilityPage({
  workspaceId,
  onNavigate,
}: CreateResponsibilityPageProps) {
  const initialParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initialScope = initialParams?.get('scopeType');
  const initialScopeId = initialParams?.get('scopeId') ?? '';

  const [name, setName] = useState('');
  const [category, setCategory] = useState<
    'functional' | 'operational' | 'coordination' | 'governance' | 'other'
  >('operational');
  const [typeLabel, setTypeLabel] = useState('');
  const [scopeType, setScopeType] = useState<'workspace' | 'group' | 'project'>(
    initialScope === 'group' || initialScope === 'project' ? initialScope : 'workspace',
  );
  const [scopeId, setScopeId] = useState(initialScopeId);
  const [allowMultipleAssignees, setAllowMultipleAssignees] = useState(true);
  const [description, setDescription] = useState('');

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const groupsQuery = useGroupsDirectoryQuery(workspaceId, { status: 'active', limit: 100 });
  const projectsQuery = useProjectsQuery(workspaceId, { archived: 'active', limit: 100 });
  const createMutation = useCreateResponsibilityMutation(workspaceId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await createMutation.mutateAsync({
      name: name.trim(),
      category,
      typeLabel: typeLabel.trim() || null,
      scopeType,
      scopeId: scopeType === 'group' || scopeType === 'project' ? scopeId : null,
      allowMultipleAssignees,
      description: description.trim() || null,
    });
    onNavigate(`/workspaces/${workspaceId}/responsibilities/${res.responsibility.id}`);
  };

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Create Responsibility"
        description="Define an operational accountability and assign an In-Charge lead."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          {
            label: 'Responsibilities',
            onClick: () => onNavigate(`/workspaces/${workspaceId}/responsibilities`),
          },
          { label: 'New Responsibility' },
        ]}
      />

      <FormSection title="Responsibility Details">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <FieldLabel htmlFor="resp-name" required>
              Name
            </FieldLabel>
            <Input
              id="resp-name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Frontend Development"
              className="mt-1.5"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="resp-category">Category</FieldLabel>
              <Select
                id="resp-category"
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as
                      'functional' | 'operational' | 'coordination' | 'governance' | 'other',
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
              <FieldLabel htmlFor="resp-type-label">Type / Area Label (optional)</FieldLabel>
              <Input
                id="resp-type-label"
                type="text"
                maxLength={60}
                value={typeLabel}
                onChange={(e) => setTypeLabel(e.target.value)}
                placeholder="e.g., Engineering"
                className="mt-1.5"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="resp-scope">Scope</FieldLabel>
              <Select
                id="resp-scope"
                value={scopeType}
                onChange={(e) => {
                  setScopeType(e.target.value as 'workspace' | 'group' | 'project');
                  setScopeId('');
                }}
                className="mt-1.5"
              >
                <option value="workspace">Workspace-wide</option>
                <option value="group">Group-scoped</option>
                <option value="project">Project-scoped</option>
              </Select>
            </div>
            {scopeType === 'group' && (
              <div>
                <FieldLabel htmlFor="resp-group" required>
                  Target Group
                </FieldLabel>
                <Select
                  id="resp-group"
                  required
                  value={scopeId}
                  onChange={(e) => setScopeId(e.target.value)}
                  className="mt-1.5"
                >
                  <option value="">Select a group...</option>
                  {(groupsQuery.data?.items ?? []).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.visibility})
                    </option>
                  ))}
                </Select>
              </div>
            )}
            {scopeType === 'project' && (
              <div>
                <FieldLabel htmlFor="resp-project" required>
                  Target Project
                </FieldLabel>
                <Select
                  id="resp-project"
                  required
                  value={scopeId}
                  onChange={(e) => setScopeId(e.target.value)}
                  className="mt-1.5"
                >
                  <option value="">Select a project...</option>
                  {(projectsQuery.data?.items ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.visibility})
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={allowMultipleAssignees}
              onChange={(e) => setAllowMultipleAssignees(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--brand-primary)]"
            />
            <span>Allow multiple assignees (up to one active In-Charge)</span>
          </label>

          <div>
            <FieldLabel htmlFor="resp-description">Description</FieldLabel>
            <Textarea
              id="resp-description"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this responsibility covers..."
              className="mt-1.5"
            />
          </div>

          {createMutation.isError && (
            <p className="text-sm text-[var(--status-danger-fg)]" role="alert">
              {getErrorMessage(createMutation.error)}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities`)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              {createMutation.isPending ? 'Creating...' : 'Create Responsibility'}
            </Button>
          </div>
        </form>
      </FormSection>
    </div>
  );
}
