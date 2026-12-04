import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockApiRequest = vi.fn();

vi.mock('../../lib/api-client', () => ({
  apiRequest: (...args: unknown[]) => mockApiRequest(...args),
}));

import { mobileProjectsApi } from './api';

describe('@bitone/mobile projects API client', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('lists projects with status, archived, and membership filters', async () => {
    mockApiRequest.mockResolvedValue({
      data: {
        items: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
      },
    });

    await mobileProjectsApi.list('ws-1', {
      status: 'active',
      archived: 'active',
      membership: 'mine',
    });

    expect(mockApiRequest).toHaveBeenCalledWith(
      '/api/v1/workspaces/ws-1/projects?status=active&archived=active&membership=mine',
    );
  });

  it('calls archive, restore, transfer-ownership, and leave endpoints', async () => {
    mockApiRequest.mockResolvedValue({ data: {} });

    await mobileProjectsApi.archive('ws-1', 'proj-1');
    expect(mockApiRequest).toHaveBeenCalledWith(
      '/api/v1/workspaces/ws-1/projects/proj-1/archive',
      { method: 'POST' },
    );

    await mobileProjectsApi.restore('ws-1', 'proj-1');
    expect(mockApiRequest).toHaveBeenCalledWith(
      '/api/v1/workspaces/ws-1/projects/proj-1/restore',
      { method: 'POST' },
    );

    await mobileProjectsApi.transferOwnership('ws-1', 'proj-1', { ownerMembershipId: 'm-2' });
    expect(mockApiRequest).toHaveBeenCalledWith(
      '/api/v1/workspaces/ws-1/projects/proj-1/transfer-ownership',
      { method: 'POST', body: { ownerMembershipId: 'm-2' } },
    );

    await mobileProjectsApi.leave('ws-1', 'proj-1');
    expect(mockApiRequest).toHaveBeenCalledWith(
      '/api/v1/workspaces/ws-1/projects/proj-1/leave',
      { method: 'POST' },
    );
  });
});
