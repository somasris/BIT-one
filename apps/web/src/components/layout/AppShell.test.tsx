import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { peopleGroupsApi } from '../../features/people-groups/api';
import { rbacApi } from '../../features/rbac/api';
import { responsibilitiesApi } from '../../features/responsibilities/api';
import { workspaceApi } from '../../features/workspace/api';
import { WorkspaceOverviewPage } from '../../features/workspace/pages/WorkspaceOverviewPage';
import { useAuthStore } from '../../stores/auth.store';
import { useThemeStore } from '../../stores/theme.store';
import { AppShell } from './AppShell';

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('@bitone/web AppShell, Theme, and Workspace Dashboard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useThemeStore.getState().setTheme('light');
    useAuthStore.setState({
      user: {
        id: 'u-1',
        email: 'alice@bitone.dev',
        displayName: 'Alice Lead',
        isActive: true,
        emailVerifiedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      isHydrated: true,
    });
  });

  it('renders AppShell with workspace navigation and toggles dark theme', async () => {
    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue({ workspaces: [] });
    vi.spyOn(workspaceApi, 'listMyInvitations').mockResolvedValue({ invitations: [] });
    vi.spyOn(workspaceApi, 'getWorkspace').mockResolvedValue({
      workspace: {
        id: 'ws-1',
        name: 'PS Core',
        slug: 'ps-core',
        description: 'Core team',
        status: 'active',
        membershipId: 'm-1',
        membershipStatus: 'active',
        memberCount: 4,
        createdByUserId: 'u-1',
        deactivatedAt: null,
        settings: {
          id: 'set-1',
          workspaceId: 'ws-1',
          timezone: 'UTC',
          allowMemberInvites: false,
          defaultMemberRoleKey: 'workspace_member',
          metadata: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'u-1',
      scopeType: 'workspace',
      scopeId: 'ws-1',
      permissions: ['workspace:read'],
      deniedPermissions: [],
      assignments: [],
    });

    const onNavigate = vi.fn();
    renderWithQuery(
      <AppShell currentPath="/workspaces/ws-1" workspaceId="ws-1" onNavigate={onNavigate}>
        <div>Dashboard Content</div>
      </AppShell>,
    );

    expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'People' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Groups' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Responsibilities' })).toBeInTheDocument();

    // Without workspace:update, Workspace Settings is hidden
    expect(screen.queryByRole('button', { name: 'Workspace Settings' })).not.toBeInTheDocument();

    // Toggle dark mode via Topbar button
    const themeBtn = screen.getByRole('button', { name: 'Switch to dark theme' });
    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(useThemeStore.getState().resolved).toBe('dark');
  });

  it('renders WorkspaceOverviewPage with real stats and section cards', async () => {
    vi.spyOn(workspaceApi, 'getWorkspace').mockResolvedValue({
      workspace: {
        id: 'ws-1',
        name: 'PS Core',
        slug: 'ps-core',
        description: 'Main coordination space',
        status: 'active',
        membershipId: 'm-1',
        membershipStatus: 'active',
        memberCount: 6,
        createdByUserId: 'u-1',
        deactivatedAt: null,
        settings: {
          id: 'set-1',
          workspaceId: 'ws-1',
          timezone: 'UTC',
          allowMemberInvites: true,
          defaultMemberRoleKey: 'workspace_member',
          metadata: {},
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'u-1',
      scopeType: 'workspace',
      scopeId: 'ws-1',
      permissions: ['user:read', 'group:read', 'responsibility:read'],
      deniedPermissions: [],
      assignments: [],
    });
    vi.spyOn(peopleGroupsApi, 'listPeople').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 5, total: 6, totalPages: 2 },
    });
    vi.spyOn(peopleGroupsApi, 'listGroups').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 6, total: 3, totalPages: 1 },
    });
    vi.spyOn(responsibilitiesApi, 'list').mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 6, total: 2, totalPages: 1 },
    });

    renderWithQuery(<WorkspaceOverviewPage workspaceId="ws-1" onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Welcome back, Alice Lead' })).toBeInTheDocument();
    });
    expect(screen.getByText('Active Members')).toBeInTheDocument();
    expect(screen.getByText('Active Groups')).toBeInTheDocument();
    expect(screen.getByText('Active Responsibilities')).toBeInTheDocument();
    expect(screen.getByText('People Overview')).toBeInTheDocument();
    expect(screen.getByText('Groups Overview')).toBeInTheDocument();
  });
});
