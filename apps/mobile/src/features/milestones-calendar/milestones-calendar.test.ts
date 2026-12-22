import { describe, expect, it, vi } from 'vitest';
import { mobileMilestonesCalendarApi } from './api';

vi.mock('../../lib/api-client', () => ({
  apiRequest: vi.fn(async (path: string) => {
    if (path.includes('/calendar/events')) {
      return { data: { event: { id: 'e1', title: 'Sync' } } };
    }
    if (path.includes('/calendar')) {
      return { data: { timezone: 'UTC', from: '2026-12-01', to: '2026-12-31', items: [] } };
    }
    if (path.includes('/timeline')) {
      return { data: { timeline: { milestones: [], unassignedTasks: [] } } };
    }
    return { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 } };
  }),
}));

describe('@bitone/mobile milestones-calendar api', () => {
  it('fetches calendar feed with query params', async () => {
    const res = await mobileMilestonesCalendarApi.getCalendarFeed('ws1', {
      from: '2026-12-01',
      to: '2026-12-31',
      scope: 'me',
    });
    expect(res.timezone).toBe('UTC');
  });

  it('fetches project timeline', async () => {
    const res = await mobileMilestonesCalendarApi.getProjectTimeline('ws1', 'p1');
    expect(res.milestones).toEqual([]);
  });

  it('fetches calendar event details', async () => {
    const res = await mobileMilestonesCalendarApi.getCalendarEvent('ws1', 'e1');
    expect(res.id).toBe('e1');
  });
});
