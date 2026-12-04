import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../../stores/auth.store';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { peopleGroupsApi } from '../people-groups/api';
import { rbacApi } from '../rbac/api';
import { responsibilitiesApi } from '../responsibilities/api';
import { workspaceApi } from '../workspace/api';
import { projectsApi } from './api';
import { ProjectOverviewPage } from './pages/ProjectOverviewPage';
import { ProjectsDirectoryPage } from './pages/ProjectsDirectoryPage';

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('@bitone/web projects UI', () => {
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

  it('renders ProjectsDirectoryPage and hides Create Project when lacking project:create', async () => {
    vi.spyOn(workspaceApi, 'getWorkspace').mockResolvedValue({
      workspace: {
        id: 'ws-1',
        name: 'PS Core',
        slug: 'ps-core',
        description: null,
        status: 'active',
        memberCount: 2,
        membershipId: 'm-1',
        membershipStatus: 'active',
        createdByUserId: 'u-1',
        deactivatedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        settings: {
          id: 'ws-set-1',
          workspaceId: 'ws-1',
          timezone: 'UTC',
          defaultMemberRoleKey: 'workspace_member',
          allowMemberInvites: false,
          metadata: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      },
    });

    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'u-1',
      scopeType: 'workspace',
      scopeId: 'ws-1',
      permissions: ['project:read'],
      deniedPermissions: [],
      assignments: [],
    });

    vi.spyOn(projectsApi, 'list').mockResolvedValue({
      items: [
        {
          id: 'proj-1',
          workspaceId: 'ws-1',
          name: 'Platform Rollout',
          slug: 'platform-rollout',
          description: 'Core rollout project',
          visibility: 'public',
          status: 'active',
          isArchived: false,
          startDate: '2026-12-01',
          targetDate: '2026-12-31',
          completedAt: null,
          archivedAt: null,
          owner: {
            membershipId: 'm-1',
            userId: 'u-1',
            displayName: 'Test User',
            email: 'user@example.com',
            status: 'active',
          },
          memberCount: 3,
          leadCount: 1,
          myProjectRole: 'member',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    renderWithQuery(<ProjectsDirectoryPage workspaceId="ws-1" onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Platform Rollout')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /create project/i })).not.toBeInTheDocument();
  });

  it('renders ProjectOverviewPage with owner, dates, members, and project responsibilities', async () => {
    vi.spyOn(workspaceApi, 'getWorkspace').mockResolvedValue({
      workspace: {
        id: 'ws-1',
        name: 'PS Core',
        slug: 'ps-core',
        description: null,
        status: 'active',
        memberCount: 2,
        membershipId: 'm-1',
        membershipStatus: 'active',
        createdByUserId: 'u-1',
        deactivatedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        settings: {
          id: 'ws-set-1',
          workspaceId: 'ws-1',
          timezone: 'UTC',
          defaultMemberRoleKey: 'workspace_member',
          allowMemberInvites: false,
          metadata: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      },
    });

    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'u-1',
      scopeType: 'project',
      scopeId: 'proj-1',
      permissions: ['project:read', 'responsibility:read'],
      deniedPermissions: [],
      assignments: [],
    });

    vi.spyOn(projectsApi, 'get').mockResolvedValue({
      project: {
        id: 'proj-1',
        workspaceId: 'ws-1',
        name: 'Platform Rollout',
        slug: 'platform-rollout',
        description: 'Core rollout project',
        visibility: 'private',
        status: 'planned',
        isArchived: false,
        startDate: '2026-12-01',
        targetDate: '2026-12-31',
        completedAt: null,
        archivedAt: null,
        owner: {
          membershipId: 'm-1',
          userId: 'u-1',
          displayName: 'Test User',
          email: 'user@example.com',
          status: 'active',
        },
        memberCount: 1,
        leadCount: 1,
        myProjectRole: 'lead',
        createdByUserId: 'u-1',
        responsibilityCount: 1,
        inChargeSummary: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });

    vi.spyOn(projectsApi, 'listMembers').mockResolvedValue({
      items: [
        {
          id: 'pm-1',
          workspaceId: 'ws-1',
          projectId: 'proj-1',
          membershipId: 'm-1',
          userId: 'u-1',
          displayName: 'Test User',
          email: 'user@example.com',
          jobTitle: null,
          department: null,
          workspaceMembershipStatus: 'active',
          role: 'lead',
          status: 'active',
          addedByUserId: 'u-1',
          removedByUserId: null,
          joinedAt: new Date().toISOString(),
          removedAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      meta: { page: 1, limit: 6, total: 1, totalPages: 1 },
    });

    vi.spyOn(responsibilitiesApi, 'list').mockResolvedValue({
      items: [
        {
          id: 'resp-1',
          workspaceId: 'ws-1',
          name: 'Release Coordination',
          slug: 'release-coordination',
          description: null,
          category: 'coordination',
          typeLabel: null,
          scopeType: 'project',
          scopeId: 'proj-1',
          scopeName: 'Platform Rollout',
          status: 'active',
          allowMultipleAssignees: true,
          activeAssigneeCount: 1,
          inCharge: {
            assignmentId: 'a-1',
            membershipId: 'm-1',
            userId: 'u-1',
            displayName: 'Test User',
            email: 'user@example.com',
            membershipStatus: 'active',
            isInCharge: true,
            status: 'active',
            startsAt: new Date().toISOString(),
            endsAt: null,
          },
          archivedAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      pagination: { page: 1, limit: 6, total: 1, totalPages: 1 },
    });

    vi.spyOn(peopleGroupsApi, 'listPeople').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 0 },
    });

    renderWithQuery(
      <ProjectOverviewPage workspaceId="ws-1" projectId="proj-1" onNavigate={vi.fn()} />,
    );

    await waitFor(() => {
      expect(screen.getByText('Release Coordination')).toBeInTheDocument();
    });
    expect(screen.getByText('2026-12-01')).toBeInTheDocument();
    expect(screen.getByText('2026-12-31')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /edit project/i })).toBeInTheDocument();
  });
});
