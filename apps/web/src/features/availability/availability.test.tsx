import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AvailabilityCalendarPage } from './pages/AvailabilityCalendarPage';
import { MemberAvailabilityPage } from './pages/MemberAvailabilityPage';
import { MyAvailabilityPage } from './pages/MyAvailabilityPage';

vi.mock('../../lib/api-client', () => ({
  apiRequest: vi.fn(async (path: string) => {
    if (path.includes('/availability/me')) {
      return {
        data: {
          availability: {
            membershipId: 'm1',
            userId: 'u1',
            displayName: 'Alice',
            email: 'alice@bitone.dev',
            jobTitle: 'Engineer',
            department: 'Platform',
            timezone: 'UTC',
            hasConfiguredSchedule: false,
            scheduleSlots: [],
            upcomingExceptions: [],
            days: [
              {
                date: '2026-12-22',
                dayOfWeek: 2,
                status: 'unknown',
                slots: [],
                exceptions: [],
              },
            ],
          },
        },
      };
    }
    if (path.includes('/availability/calendar')) {
      return {
        data: {
          timezone: 'UTC',
          from: '2026-12-22',
          to: '2026-12-28',
          members: [
            {
              membershipId: 'm1',
              userId: 'u1',
              displayName: 'Alice',
              email: 'alice@bitone.dev',
              jobTitle: 'Engineer',
              department: 'Platform',
              timezone: 'UTC',
              hasConfiguredSchedule: true,
              scheduleSlots: [],
              upcomingExceptions: [],
              days: [
                {
                  date: '2026-12-22',
                  dayOfWeek: 2,
                  status: 'available',
                  slots: [{ startTime: '09:00', endTime: '17:00', source: 'schedule' }],
                  exceptions: [],
                },
              ],
            },
          ],
        },
      };
    }
    if (path.includes('/people/m2/availability')) {
      return {
        data: {
          availability: {
            membershipId: 'm2',
            userId: 'u2',
            displayName: 'Bob',
            email: 'bob@bitone.dev',
            jobTitle: 'Designer',
            department: 'Design',
            timezone: 'UTC',
            hasConfiguredSchedule: true,
            scheduleSlots: [],
            upcomingExceptions: [
              {
                id: 'ex1',
                workspaceId: 'ws1',
                membershipId: 'm2',
                kind: 'unavailable',
                isAllDay: true,
                allDayStartDate: '2026-12-23',
                allDayEndDate: '2026-12-24',
                startAt: null,
                endAt: null,
                reason: null,
                isReasonPrivate: true,
                isReasonRedacted: true,
                createdAt: '2026-12-01T00:00:00.000Z',
                updatedAt: '2026-12-01T00:00:00.000Z',
              },
            ],
            days: [],
          },
        },
      };
    }
    return { data: { items: [], name: 'PS Core', permissions: [] } };
  }),
  getErrorMessage: (_err: unknown, fallback: string) => fallback,
}));

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('Web Availability pages', () => {
  it('renders MyAvailabilityPage with unconfigured schedule notice', async () => {
    renderWithQuery(<MyAvailabilityPage workspaceId="ws1" onNavigate={vi.fn()} />);
    expect(await screen.findByText(/weekly schedule is not configured yet/i)).toBeInTheDocument();
  });

  it('renders AvailabilityCalendarPage with member row and status badge', async () => {
    renderWithQuery(<AvailabilityCalendarPage workspaceId="ws1" onNavigate={vi.fn()} />);
    expect(await screen.findByText('Alice')).toBeInTheDocument();
    expect((await screen.findAllByText('available')).length).toBeGreaterThanOrEqual(2);
  });

  it('renders MemberAvailabilityPage with redacted private reason notice', async () => {
    renderWithQuery(
      <MemberAvailabilityPage workspaceId="ws1" membershipId="m2" onNavigate={vi.fn()} />,
    );
    expect(await screen.findByText(/Reason is private/i)).toBeInTheDocument();
  });
});
