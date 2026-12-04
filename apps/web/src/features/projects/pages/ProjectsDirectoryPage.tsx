import { useState } from 'react';
import { Calendar, FolderKanban, Globe, Lock, Plus, Users } from 'lucide-react';
import type { ProjectStatus } from '@bitone/types';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  EmptyState,
  ErrorState,
  FilterBar,
  LoadingSkeleton,
  PageHeader,
  SearchInput,
  Select,
  StatusBadge,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { useProjectsQuery } from '../hooks';

export interface ProjectsDirectoryPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

const STATUS_BADGE_MAP: Record<string, 'neutral' | 'success' | 'warning' | 'info'> = {
  planned: 'info',
  active: 'success',
  on_hold: 'warning',
  completed: 'neutral',
};

export function ProjectsDirectoryPage({ workspaceId, onNavigate }: ProjectsDirectoryPageProps) {
  const [q, setQ] = useState('');
  const [membership, setMembership] = useState<'all' | 'mine'>('all');
  const [visibility, setVisibility] = useState<'' | 'public' | 'private'>('');
  const [status, setStatus] = useState<'' | ProjectStatus>('');
  const [archived, setArchived] = useState<'active' | 'archived' | 'all'>('active');
  const [page, setPage] = useState(1);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const projectsQuery = useProjectsQuery(workspaceId, {
    q: q.trim() || undefined,
    membership,
    visibility: visibility || undefined,
    status: status || undefined,
    archived,
    page,
    limit: 20,
  });

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Organize workspace initiatives, project teams, and project-scoped responsibilities."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Projects' },
        ]}
        actions={
          <Can permission="project:create" scopeType="workspace" scopeId={workspaceId}>
            <Button
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => onNavigate(`/workspaces/${workspaceId}/projects/new`)}
            >
              Create Project
            </Button>
          </Can>
        }
      />

      <FilterBar>
        <SearchInput
          value={q}
          onChange={(v) => {
            setQ(v);
            setPage(1);
          }}
          placeholder="Search projects by name, slug, or description..."
          className="w-full sm:w-72"
        />
        <Select
          aria-label="Filter by membership"
          value={membership}
          onChange={(e) => {
            setMembership(e.target.value as 'all' | 'mine');
            setPage(1);
          }}
          className="w-full sm:w-40"
        >
          <option value="all">All Projects</option>
          <option value="mine">My Projects</option>
        </Select>
        <Select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as '' | ProjectStatus);
            setPage(1);
          }}
          className="w-full sm:w-36"
        >
          <option value="">All Statuses</option>
          <option value="planned">Planned</option>
          <option value="active">Active</option>
          <option value="on_hold">On Hold</option>
          <option value="completed">Completed</option>
        </Select>
        <Select
          aria-label="Filter by visibility"
          value={visibility}
          onChange={(e) => {
            setVisibility(e.target.value as '' | 'public' | 'private');
            setPage(1);
          }}
          className="w-full sm:w-36"
        >
          <option value="">All Visibility</option>
          <option value="public">Public</option>
          <option value="private">Private</option>
        </Select>
        <Select
          aria-label="Filter by archival"
          value={archived}
          onChange={(e) => {
            setArchived(e.target.value as 'active' | 'archived' | 'all');
            setPage(1);
          }}
          className="w-full sm:w-36"
        >
          <option value="active">Unarchived</option>
          <option value="archived">Archived</option>
          <option value="all">All</option>
        </Select>
      </FilterBar>

      {projectsQuery.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : projectsQuery.isError ? (
        <ErrorState
          message={getErrorMessage(projectsQuery.error, 'Failed to load projects.')}
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : !projectsQuery.data || projectsQuery.data.items.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title="No projects found"
          description="Try adjusting your filters or create a new project to coordinate work."
          action={
            <Can permission="project:create" scopeType="workspace" scopeId={workspaceId}>
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => onNavigate(`/workspaces/${workspaceId}/projects/new`)}
              >
                Create Project
              </Button>
            </Can>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {projectsQuery.data.items.map((project) => (
              <Card
                key={project.id}
                className="flex flex-col justify-between transition-colors hover:border-[var(--brand-primary)]/40"
              >
                <CardContent className="space-y-3 pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`/workspaces/${workspaceId}/projects/${project.id}`)
                      }
                      className="text-left text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] cursor-pointer"
                    >
                      {project.name}
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge variant={STATUS_BADGE_MAP[project.status] ?? 'neutral'}>
                        {project.status.replace('_', ' ')}
                      </Badge>
                      {project.isArchived ? <StatusBadge status="archived" /> : null}
                    </div>
                  </div>

                  <p className="text-xs text-[var(--text-muted)] font-mono">{project.slug}</p>

                  {project.description ? (
                    <p className="line-clamp-2 text-xs text-[var(--text-secondary)]">
                      {project.description}
                    </p>
                  ) : (
                    <p className="text-xs italic text-[var(--text-muted)]">No description</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      {project.visibility === 'private' ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <Globe className="h-3 w-3" />
                      )}
                      {project.visibility}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {project.memberCount} {project.memberCount === 1 ? 'member' : 'members'}
                    </span>
                    {project.targetDate ? (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          Target {project.targetDate}
                        </span>
                      </>
                    ) : null}
                  </div>
                </CardContent>

                <CardFooter className="flex items-center justify-between border-t border-[var(--border-subtle)] py-3">
                  <span className="text-xs text-[var(--text-muted)] truncate">
                    {project.owner ? `Owner: ${project.owner.displayName}` : 'No owner'}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      onNavigate(`/workspaces/${workspaceId}/projects/${project.id}`)
                    }
                  >
                    Open
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>

          {projectsQuery.data.meta.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
              <p className="text-xs text-[var(--text-muted)]">
                Page {projectsQuery.data.meta.page} of {projectsQuery.data.meta.totalPages} (
                {projectsQuery.data.meta.total} total)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= projectsQuery.data.meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
