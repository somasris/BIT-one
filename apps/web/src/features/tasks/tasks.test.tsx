import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MyTasksPage } from './pages/MyTasksPage';
import { ProjectTasksPage } from './pages/ProjectTasksPage';

vi.mock('../workspace/hooks', () => ({
  useWorkspaceDetailQuery: () => ({ data: { id: 'ws-1', name: 'PS Core' } }),
}));

vi.mock('../projects/hooks', () => ({
  useProjectDetailQuery: () => ({
    isLoading: false,
    isError: false,
    data: {
      project: {
        id: 'proj-1',
        name: 'Alpha Project',
        isArchived: false,
        myProjectRole: 'viewer',
      },
    },
  }),
  useProjectMembersQuery: () => ({ data: { items: [] } }),
}));

vi.mock('../rbac/hooks', () => ({
  useHasPermission: () => false,
}));

vi.mock('./hooks', () => ({
  useMyTasksQuery: () => ({
    isLoading: false,
    isError: false,
    data: {
      items: [
        {
          id: 'task-1',
          workspaceId: 'ws-1',
          projectId: 'proj-1',
          parentTaskId: null,
          title: 'Ship Module 8',
          description: null,
          status: 'in_progress',
          priority: 'high',
          isArchived: false,
          isOverdue: true,
          startDate: null,
          dueDate: '2026-12-01',
          completedAt: null,
          archivedAt: null,
          createdByMembershipId: 'm-1',
          createdByUserId: 'u-1',
          createdByDisplayName: 'Owner',
          project: {
            id: 'proj-1',
            name: 'Alpha Project',
            slug: 'alpha-project',
            visibility: 'public',
            isArchived: false,
            myProjectRole: 'lead',
          },
          assignees: [],
          subtaskCount: 2,
          completedSubtaskCount: 1,
          commentCount: 0,
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, limit: 25, total: 1, totalPages: 1 },
    },
  }),
  useProjectTasksQuery: () => ({
    isLoading: false,
    isError: false,
    data: {
      items: [],
      meta: { page: 1, limit: 25, total: 0, totalPages: 1 },
    },
  }),
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('@bitone/web tasks UI', () => {
  it('renders MyTasksPage with overdue badge and subtask progress', () => {
    renderWithQuery(<MyTasksPage workspaceId="ws-1" onNavigate={vi.fn()} />);
    expect(screen.getByText('Ship Module 8')).toBeTruthy();
    expect(screen.getAllByText('Overdue').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('High').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('In Progress').length).toBeGreaterThanOrEqual(1);
  });

  it('hides Create Task button for project viewers on ProjectTasksPage', () => {
    renderWithQuery(<ProjectTasksPage workspaceId="ws-1" projectId="proj-1" onNavigate={vi.fn()} />);
    expect(screen.getByText('Alpha Project — Tasks')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /create task/i })).toBeNull();
  });
});
