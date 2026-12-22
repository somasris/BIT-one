import { describe, expect, it, vi } from 'vitest';
import { mobileAvailabilityApi } from './api';

vi.mock('../../lib/api-client', () => ({
  apiRequest: vi.fn(async (path: string) => {
    if (path.includes('/availability/me')) {
      return { data: { availability: { membershipId: 'm1', hasConfiguredSchedule: false } } };
    }
    if (path.includes('/availability/calendar')) {
      return { data: { timezone: 'UTC', from: '2026-12-22', to: '2026-12-28', members: [] } };
    }
    return { data: {} };
  }),
}));

describe('@bitone/mobile availability api', () => {
  it('fetches personal availability', async () => {
    const res = await mobileAvailabilityApi.getMyAvailability('ws1');
    expect(res.membershipId).toBe('m1');
    expect(res.hasConfiguredSchedule).toBe(false);
  });

  it('fetches workspace availability calendar', async () => {
    const res = await mobileAvailabilityApi.getWorkspaceCalendar('ws1', {
      from: '2026-12-22',
      to: '2026-12-28',
    });
    expect(res.timezone).toBe('UTC');
  });
});
