import { useState } from 'react';
import { ChevronRight, UserCheck } from 'lucide-react';
import type { PersonDirectoryItemDto } from '@bitone/types';
import {
  Badge,
  Button,
  DataTable,
  ErrorState,
  FilterBar,
  PageHeader,
  SearchInput,
  Select,
  StatusBadge,
  UserAvatar,
  type DataTableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import { usePeopleDirectoryQuery } from '../hooks';

export interface PeopleDirectoryPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function PeopleDirectoryPage({ workspaceId, onNavigate }: PeopleDirectoryPageProps) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'active' | 'suspended' | 'left' | 'removed'>('active');
  const [sortBy, setSortBy] = useState<'displayName' | 'joinedAt'>('displayName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const directoryQuery = usePeopleDirectoryQuery(workspaceId, {
    q: q.trim() || undefined,
    status,
    sortBy,
    sortOrder,
    page,
    limit: 20,
  });

  const columns: DataTableColumn<PersonDirectoryItemDto>[] = [
    {
      key: 'person',
      header: 'Member',
      render: (person) => (
        <div className="flex items-center gap-3">
          <UserAvatar name={person.displayName} size="sm" />
          <div className="min-w-0">
            <p className="font-medium text-[var(--text-primary)] truncate">{person.displayName}</p>
            <p className="text-xs text-[var(--text-muted)] truncate">{person.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'title',
      header: 'Role & Department',
      hideOnMobile: true,
      render: (person) => (
        <div className="space-y-1">
          {person.jobTitle || person.department ? (
            <p className="text-xs text-[var(--text-primary)]">
              {[person.jobTitle, person.department].filter(Boolean).join(' · ')}
            </p>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">—</p>
          )}
          <div className="flex flex-wrap gap-1">
            {person.roles.length > 0 ? (
              person.roles.map((r) => (
                <Badge key={r.assignmentId} variant="neutral">
                  {r.roleName}
                </Badge>
              ))
            ) : (
              <Badge variant="neutral">Member</Badge>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'groups',
      header: 'Groups',
      hideOnMobile: true,
      render: (person) => (
        <span className="text-xs text-[var(--text-secondary)]">
          {person.groupCount} {person.groupCount === 1 ? 'group' : 'groups'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (person) => <StatusBadge status={person.status} />,
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: () => <ChevronRight className="ml-auto h-4 w-4 text-[var(--text-muted)]" />,
    },
  ];

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="space-y-6">
      <PageHeader
        title="People Directory"
        description="Browse workspace members, roles, and group participation."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'People' },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<UserCheck className="h-3.5 w-3.5" />}
            onClick={() => onNavigate(`/workspaces/${workspaceId}/members`)}
          >
            Manage Members
          </Button>
        }
      />

      <FilterBar>
        <SearchInput
          ariaLabel="Search people"
          value={q}
          onChange={(val) => {
            setQ(val);
            setPage(1);
          }}
          placeholder="Search by name, email, title, or department..."
        />

        <Can permission="workspace:manage_members" scopeType="workspace" scopeId={workspaceId}>
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as typeof status);
              setPage(1);
            }}
            className="w-auto min-w-[130px]"
          >
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="left">Left</option>
            <option value="removed">Removed</option>
          </Select>
        </Can>

        <Select
          aria-label="Sort by"
          value={`${sortBy}:${sortOrder}`}
          onChange={(e) => {
            const [nextSort, nextOrder] = e.target.value.split(':') as [
              'displayName' | 'joinedAt',
              'asc' | 'desc',
            ];
            setSortBy(nextSort);
            setSortOrder(nextOrder);
            setPage(1);
          }}
          className="w-auto min-w-[160px]"
        >
          <option value="displayName:asc">Name (A–Z)</option>
          <option value="displayName:desc">Name (Z–A)</option>
          <option value="joinedAt:desc">Newest Members</option>
          <option value="joinedAt:asc">Oldest Members</option>
        </Select>
      </FilterBar>

      {directoryQuery.isError ? (
        <ErrorState
          title="Unable to load people directory"
          message={getErrorMessage(directoryQuery.error)}
          onRetry={() => void directoryQuery.refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={directoryQuery.data?.items ?? []}
          rowKey={(person) => person.membershipId}
          isLoading={directoryQuery.isLoading}
          onRowClick={(person) =>
            onNavigate(`/workspaces/${workspaceId}/people/${person.membershipId}`)
          }
          emptyTitle="No people found"
          emptyDescription="Try adjusting your search or filter criteria."
          pagination={
            directoryQuery.data
              ? {
                  page: directoryQuery.data.meta.page,
                  totalPages: Math.max(1, directoryQuery.data.meta.totalPages),
                  total: directoryQuery.data.meta.total,
                  onPageChange: setPage,
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
