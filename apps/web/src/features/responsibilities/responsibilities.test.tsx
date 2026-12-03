import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../../stores/auth.store';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { peopleGroupsApi } from '../people-groups/api';
import { rbacApi } from '../rbac/api';
import { responsibilitiesApi } from './api';
import { ResponsibilitiesDirectoryPage } from './pages/ResponsibilitiesDirectoryPage';
import { ResponsibilityDetailPage } from './pages/ResponsibilityDetailPage';

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('@bitone/web responsibilities UI', () => {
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

  it('renders ResponsibilitiesDirectoryPage with In-Charge badge and permission-gated Create button', async () => {
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'u-1',
      scopeType: 'workspace',
      scopeId: 'ws-1',
      permissions: ['responsibility:read'],
      deniedPermissions: [],
      assignments: [],
    });

    vi.spyOn(responsibilitiesApi, 'list').mockResolvedValue({
      items: [
        {
          id: 'resp-1',
          workspaceId: 'ws-1',
          name: 'Frontend Development',
          slug: 'frontend-development',
          description: 'Owns web UI delivery',
          category: 'functional',
          typeLabel: 'Engineering',
          scopeType: 'workspace',
          scopeId: null,
          scopeName: null,
          status: 'active',
          allowMultipleAssignees: true,
          activeAssigneeCount: 2,
          inCharge: {
            assignmentId: 'assign-1',
            membershipId: 'mem-1',
            userId: 'u-2',
            displayName: 'Alice Lead',
            email: 'alice@example.com',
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
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    const onNavigate = vi.fn();
    renderWithQuery(<ResponsibilitiesDirectoryPage workspaceId="ws-1" onNavigate={onNavigate} />);

    await waitFor(() => {
      expect(screen.getByText('Frontend Development')).toBeTruthy();
    });
    expect(screen.getByText('In-Charge: Alice Lead')).toBeTruthy();
    expect(screen.queryByText('Create Responsibility')).toBeNull();

    fireEvent.click(screen.getByText('Frontend Development'));
    expect(onNavigate).toHaveBeenCalledWith('/workspaces/ws-1/responsibilities/resp-1');
  });

  it('renders ResponsibilityDetailPage and shows assign/transfer controls for responsibility:assign holders', async () => {
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'u-1',
      scopeType: 'workspace',
      scopeId: 'ws-1',
      permissions: ['responsibility:read', 'responsibility:assign'],
      deniedPermissions: [],
      assignments: [],
    });

    vi.spyOn(responsibilitiesApi, 'get').mockResolvedValue({
      responsibility: {
        id: 'resp-1',
        workspaceId: 'ws-1',
        name: 'Backend Development',
        slug: 'backend-development',
        description: 'Owns API services',
        category: 'functional',
        typeLabel: null,
        scopeType: 'workspace',
        scopeId: null,
        scopeName: null,
        status: 'active',
        allowMultipleAssignees: true,
        activeAssigneeCount: 1,
        inCharge: null,
        archivedAt: null,
        createdByUserId: 'u-1',
        activeAssignments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });

    vi.spyOn(responsibilitiesApi, 'listAssignments').mockResolvedValue({
      items: [
        {
          id: 'assign-1',
          workspaceId: 'ws-1',
          responsibilityId: 'resp-1',
          responsibilityName: 'Backend Development',
          responsibilitySlug: 'backend-development',
          responsibilityCategory: 'functional',
          scopeType: 'workspace',
          scopeId: null,
          scopeName: null,
          membershipId: 'mem-1',
          userId: 'u-2',
          displayName: 'Bob Dev',
          email: 'bob@example.com',
          jobTitle: 'Engineer',
          department: 'Eng',
          membershipStatus: 'active',
          isInCharge: true,
          status: 'active',
          startsAt: new Date().toISOString(),
          endsAt: null,
          endedAt: null,
          endReason: null,
          notes: null,
          assignedByUserId: 'u-1',
          endedByUserId: null,
          transferredFromAssignmentId: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });

    vi.spyOn(peopleGroupsApi, 'listPeople').mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 1 },
    });

    renderWithQuery(
      <ResponsibilityDetailPage
        workspaceId="ws-1"
        responsibilityId="resp-1"
        onNavigate={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Backend Development')).toBeTruthy();
      expect(screen.getByText('Assign Member')).toBeTruthy();
    });
    expect(screen.getByText('Bob Dev')).toBeTruthy();
    expect(screen.getByText('In-Charge')).toBeTruthy();
    expect(screen.getByText('Transfer')).toBeTruthy();
  });
});
