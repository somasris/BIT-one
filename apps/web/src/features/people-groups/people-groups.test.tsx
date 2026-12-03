import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../../stores/auth.store';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { rbacApi } from '../rbac/api';
import { peopleGroupsApi } from './api';
import { GroupDetailPage } from './pages/GroupDetailPage';
import { GroupsDirectoryPage } from './pages/GroupsDirectoryPage';
import { PeopleDirectoryPage } from './pages/PeopleDirectoryPage';

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('@bitone/web people-groups UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      user: {
        id: 'u-1',
        email: 'user@example.com',
        displayName: 'Test User',
        isActive: true,
        emailVerifiedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      isHydrated: true,
    });
    useWorkspaceStore.getState().clearWorkspaceContext();
  });

  it('renders PeopleDirectoryPage and navigates to member profile', async () => {
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'u-1',
      scopeType: 'workspace',
      scopeId: 'ws-1',
      permissions: ['workspace:read', 'user:read'],
      deniedPermissions: [],
      assignments: [],
    });
    vi.spyOn(peopleGroupsApi, 'listPeople').mockResolvedValue({
      items: [
        {
          membershipId: 'm-1',
          workspaceId: 'ws-1',
          userId: 'u-1',
          email: 'alice@example.com',
          displayName: 'Alice Lead',
          status: 'active',
          jobTitle: 'Staff Engineer',
          department: 'Platform',
          location: 'Remote',
          roles: [
            { assignmentId: 'a-1', roleId: 'r-1', roleKey: 'workspace_member', roleName: 'Member' },
          ],
          groupCount: 2,
          joinedAt: new Date().toISOString(),
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    const onNavigate = vi.fn();
    renderWithQuery(<PeopleDirectoryPage workspaceId="ws-1" onNavigate={onNavigate} />);

    await waitFor(() => {
      expect(screen.getByText('Alice Lead')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Alice Lead'));
    expect(onNavigate).toHaveBeenCalledWith('/workspaces/ws-1/people/m-1');
  });

  it('renders GroupsDirectoryPage and switches to My Groups', async () => {
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'u-1',
      scopeType: 'workspace',
      scopeId: 'ws-1',
      permissions: ['group:read', 'group:create'],
      deniedPermissions: [],
      assignments: [],
    });
    const listSpy = vi.spyOn(peopleGroupsApi, 'listGroups').mockResolvedValue({
      items: [
        {
          id: 'g-1',
          workspaceId: 'ws-1',
          name: 'Platform Guild',
          slug: 'platform-guild',
          description: 'Core platform team',
          visibility: 'public',
          status: 'active',
          memberCount: 5,
          leaderCount: 1,
          myGroupRole: 'leader',
          archivedAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    const onNavigate = vi.fn();
    renderWithQuery(<GroupsDirectoryPage workspaceId="ws-1" onNavigate={onNavigate} />);

    await waitFor(() => {
      expect(screen.getByText('Platform Guild')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'My Groups' }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith('ws-1', expect.objectContaining({ membership: 'mine' }));
    });
  });

  it('respects OD-5.4 (leader without group:delete cannot archive) on GroupDetailPage', async () => {
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'u-1',
      scopeType: 'workspace',
      scopeId: 'ws-1',
      permissions: ['group:read', 'task:create'],
      deniedPermissions: [],
      assignments: [],
    });
    vi.spyOn(peopleGroupsApi, 'getGroup').mockResolvedValue({
      group: {
        id: 'g-1',
        workspaceId: 'ws-1',
        name: 'Platform Guild',
        slug: 'platform-guild',
        description: null,
        visibility: 'public',
        status: 'active',
        memberCount: 1,
        leaderCount: 1,
        myGroupRole: 'leader',
        createdByUserId: 'u-1',
        archivedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    vi.spyOn(peopleGroupsApi, 'listGroupMembers').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
    });
    vi.spyOn(peopleGroupsApi, 'listPeople').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
    });

    renderWithQuery(<GroupDetailPage workspaceId="ws-1" groupId="g-1" onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Platform Guild')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: 'Edit Group' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive Group' })).not.toBeInTheDocument();
  });
});
