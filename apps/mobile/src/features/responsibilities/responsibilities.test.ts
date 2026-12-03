import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockApiRequest = vi.fn();

vi.mock('../../lib/api-client', () => ({
  apiRequest: (...args: unknown[]) => mockApiRequest(...args),
}));

import { mobileResponsibilitiesApi } from './api';

describe('@bitone/mobile responsibilities API client', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('calls workspace-scoped responsibilities list endpoint and unwraps data', async () => {
    mockApiRequest.mockResolvedValue({
      data: {
        items: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      },
    });

    const result = await mobileResponsibilitiesApi.list('ws-1', {
      status: 'active',
      q: 'frontend',
    });

    expect(mockApiRequest).toHaveBeenCalledWith(
      '/api/v1/workspaces/ws-1/responsibilities?q=frontend&status=active',
    );
    expect(result.items).toEqual([]);
  });

  it('calls transfer endpoint with targetMembershipId', async () => {
    mockApiRequest.mockResolvedValue({
      data: {
        assignment: { id: 'assign-2' },
      },
    });

    const assignment = await mobileResponsibilitiesApi.transferAssignment(
      'ws-1',
      'resp-1',
      'assign-1',
      { targetMembershipId: 'mem-2' },
    );

    expect(mockApiRequest).toHaveBeenCalledWith(
      '/api/v1/workspaces/ws-1/responsibilities/resp-1/assignments/assign-1/transfer',
      { method: 'POST', body: { targetMembershipId: 'mem-2' } },
    );
    expect(assignment.id).toBe('assign-2');
  });
});
