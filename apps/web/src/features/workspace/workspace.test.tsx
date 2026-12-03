import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../../stores/auth.store';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { workspaceApi } from './api';
import { WorkspaceSwitcher } from './components/WorkspaceSwitcher';
import { WorkspacesPage } from './pages/WorkspacesPage';

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('@bitone/web workspace UI', () => {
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

  it('renders empty state when user has zero workspace memberships', async () => {
    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue({ workspaces: [] });
    vi.spyOn(workspaceApi, 'listMyInvitations').mockResolvedValue({ invitations: [] });
    const onNavigate = vi.fn();

    renderWithQuery(<WorkspacesPage onNavigate={onNavigate} />);

    await waitFor(() => {
      expect(screen.getByText('No workspaces yet')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create Workspace' }));
    expect(onNavigate).toHaveBeenCalledWith('/workspaces/new');
  });

  it('lists workspaces and switches active workspace via WorkspaceSwitcher', async () => {
    const ws1 = {
      id: 'ws-1',
      name: 'PS Core',
      slug: 'ps-core',
      description: 'Initial workspace',
      status: 'active',
      membershipId: 'm-1',
      membershipStatus: 'active',
      memberCount: 3,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const ws2 = {
      ...ws1,
      id: 'ws-2',
      name: 'Alpha Ops',
      slug: 'alpha-ops',
    };

    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue({ workspaces: [ws1, ws2] });
    vi.spyOn(workspaceApi, 'switchWorkspace').mockResolvedValue({
      context: { workspaceId: 'ws-2', userId: 'u-1', membershipId: 'm-1' },
      workspace: {
        ...ws2,
        createdByUserId: 'u-1',
        deactivatedAt: null,
        settings: null,
      },
      permissions: ['workspace:read'],
      deniedPermissions: [],
    });

    const onNavigate = vi.fn();
    renderWithQuery(<WorkspaceSwitcher onNavigate={onNavigate} />);

    const select = await screen.findByLabelText('Active Workspace');
    fireEvent.change(select, { target: { value: 'ws-2' } });

    await waitFor(() => {
      expect(useWorkspaceStore.getState().activeWorkspaceId).toBe('ws-2');
      expect(onNavigate).toHaveBeenCalledWith('/workspaces/ws-2');
    });
  });
});
