import { Plus, ShieldAlert, UserCheck } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { useHasPermission } from '../../rbac/hooks';
import { useResponsibilitiesQuery } from '../../responsibilities/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useProjectDetailQuery } from '../hooks';

export interface ProjectResponsibilitiesPageProps {
  workspaceId: string;
  projectId: string;
  onNavigate: (path: string) => void;
}

export function ProjectResponsibilitiesPage({
  workspaceId,
  projectId,
  onNavigate,
}: ProjectResponsibilitiesPageProps) {
  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const projectQuery = useProjectDetailQuery(workspaceId, projectId);
  const responsibilitiesQuery = useResponsibilitiesQuery(workspaceId, {
    scopeType: 'project',
    scopeId: projectId,
    limit: 50,
  });

  const canAssign = useHasPermission('responsibility:assign', 'project', projectId);
  const workspaceName = wsQuery.data?.name ?? 'Workspace';
  const project = projectQuery.data?.project;

  if (projectQuery.isLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  if (projectQuery.isError || !project) {
    return (
      <ErrorState
        message={getErrorMessage(projectQuery.error, 'Project not found.')}
        onRetry={() => void projectQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${project.name} — Responsibilities`}
        description="Operational responsibilities and In-Charge accountability scoped to this project."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Projects', onClick: () => onNavigate(`/workspaces/${workspaceId}/projects`) },
          {
            label: project.name,
            onClick: () => onNavigate(`/workspaces/${workspaceId}/projects/${projectId}`),
          },
          { label: 'Responsibilities' },
        ]}
        actions={
          canAssign && !project.isArchived ? (
            <Button
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() =>
                onNavigate(
                  `/workspaces/${workspaceId}/responsibilities/new?scopeType=project&scopeId=${projectId}`,
                )
              }
            >
              Create Responsibility
            </Button>
          ) : null
        }
      />

      {responsibilitiesQuery.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : responsibilitiesQuery.isError ? (
        <ErrorState
          message={getErrorMessage(
            responsibilitiesQuery.error,
            'Failed to load project responsibilities.',
          )}
          onRetry={() => void responsibilitiesQuery.refetch()}
        />
      ) : !responsibilitiesQuery.data || responsibilitiesQuery.data.items.length === 0 ? (
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="No project responsibilities yet"
          description="Create a project-scoped responsibility and assign an In-Charge from active project members."
          action={
            canAssign && !project.isArchived ? (
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() =>
                  onNavigate(
                    `/workspaces/${workspaceId}/responsibilities/new?scopeType=project&scopeId=${projectId}`,
                  )
                }
              >
                Create Responsibility
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {responsibilitiesQuery.data.items.map((r) => (
            <Card key={r.id}>
              <CardContent className="space-y-3 pt-5">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(`/workspaces/${workspaceId}/responsibilities/${r.id}`)
                    }
                    className="text-left text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] cursor-pointer"
                  >
                    {r.name}
                  </button>
                  <Badge variant={r.status === 'active' ? 'success' : 'neutral'}>{r.status}</Badge>
                </div>

                {r.description ? (
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                    {r.description}
                  </p>
                ) : null}

                <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                  <span className="text-xs text-[var(--text-muted)]">
                    {r.category} · {r.activeAssigneeCount} active
                  </span>
                  {r.inCharge ? (
                    <Badge variant="success">
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="h-3 w-3" />
                        In-Charge: {r.inCharge.displayName}
                      </span>
                    </Badge>
                  ) : (
                    <Badge variant="warning">No In-Charge</Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
