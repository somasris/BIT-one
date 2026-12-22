import { describe, expect, it, vi } from 'vitest';
import { mobileTasksApi } from './api';

const apiRequestMock = vi.fn().mockResolvedValue({ data: { items: [], meta: { total: 0 } } });

vi.mock('../../lib/api-client', () => ({
  apiRequest: (...args: unknown[]) => apiRequestMock(...args),
}));

describe('@bitone/mobile tasks API', () => {
  it('calls project tasks and my tasks endpoints with expected query parameters', async () => {
    await mobileTasksApi.listProjectTasks('ws-1', 'proj-1', {
      status: 'in_progress',
      overdue: true,
    });
    expect(apiRequestMock).toHaveBeenCalledWith(
      '/api/v1/workspaces/ws-1/projects/proj-1/tasks?status=in_progress&overdue=true',
    );

    await mobileTasksApi.listMyTasks('ws-1', { scope: 'assigned', priority: 'urgent' });
    expect(apiRequestMock).toHaveBeenCalledWith(
      '/api/v1/workspaces/ws-1/tasks/me?scope=assigned&priority=urgent',
    );
  });

  it('calls task transition and assignment endpoints', async () => {
    await mobileTasksApi.transitionStatus('ws-1', 'task-1', { status: 'completed' });
    expect(apiRequestMock).toHaveBeenCalledWith('/api/v1/workspaces/ws-1/tasks/task-1/status', {
      method: 'POST',
      body: { status: 'completed' },
    });

    await mobileTasksApi.assignMember('ws-1', 'task-1', { membershipId: 'm-1' });
    expect(apiRequestMock).toHaveBeenCalledWith(
      '/api/v1/workspaces/ws-1/tasks/task-1/assignments',
      {
        method: 'POST',
        body: { membershipId: 'm-1' },
      },
    );
  });
});
