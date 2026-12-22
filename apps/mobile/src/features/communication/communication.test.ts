import { describe, expect, it, vi } from 'vitest';
import { mobileCommunicationApi } from './api';

vi.mock('../../lib/api-client', () => ({
  apiRequest: vi.fn(async (path: string) => {
    if (path.includes('/messages')) {
      return { data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 1 } };
    }
    return { data: { channels: [{ id: 'ch1', name: 'General', slug: 'general' }] } };
  }),
}));

describe('@bitone/mobile communication api', () => {
  it('lists accessible channels', async () => {
    const res = await mobileCommunicationApi.listChannels('ws1');
    expect(res).toHaveLength(1);
    expect(res[0]!.slug).toBe('general');
  });

  it('lists channel messages', async () => {
    const res = await mobileCommunicationApi.listMessages('ws1', 'ch1');
    expect(res.items).toEqual([]);
  });
});
