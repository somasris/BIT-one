import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CalendarPage } from './pages/CalendarPage';
import { MilestonesDirectoryPage } from './pages/MilestonesDirectoryPage';
import { ProjectTimelinePage } from './pages/ProjectTimelinePage';

vi.mock('../../lib/api-client', () => ({
  apiRequest: vi.fn(async (path: string) => {
    if (path.includes('/calendar/upcoming')) {
      return {
        data: {
          timezone: 'UTC',
          from: '2026-12-01',
          to: '2026-12-15',
          items: [
            {
              id: 'm1',
              kind: 'milestone',
              workspaceId: 'ws1',
              projectId: 'p1',
              projectName: 'Core',
              projectVisibility: 'public',
              milestoneId: 'm1',
              title: 'Alpha Milestone',
              status: 'in_progress',
              priority: null,
              isAllDay: true,
              startDate: '2026-12-10',
              endDate: '2026-12-10',
              startAt: null,
              endAt: null,
              isOverdue: false,
              isArchived: false,
              visibility: null,
              progressPercent: 50,
            },
          ],
        },
      };
    }
    if (path.includes('/calendar?')) {
      return {
        data: {
          timezone: 'UTC',
          from: '2026-12-01',
          to: '2026-12-31',
          items: [
            {
              id: 'e1',
              kind: 'event',
              workspaceId: 'ws1',
              projectId: null,
              projectName: null,
              projectVisibility: null,
              milestoneId: null,
              title: 'Design Review',
              status: null,
              priority: null,
              isAllDay: true,
              startDate: '2026-12-22',
              endDate: '2026-12-23',
              startAt: null,
              endAt: null,
              isOverdue: false,
              isArchived: false,
              visibility: 'public',
              progressPercent: null,
            },
          ],
        },
      };
    }
    if (path.includes('/timeline')) {
      return {
        data: {
          timeline: {
            project: {
              id: 'p1',
              name: 'Core',
              slug: 'core',
              status: 'active',
              visibility: 'public',
              isArchived: false,
              startDate: '2026-12-01',
              targetDate: '2026-12-31',
              myProjectRole: 'lead',
            },
            milestones: [
              {
                id: 'm1',
                workspaceId: 'ws1',
                projectId: 'p1',
                title: 'Alpha Launch',
                description: null,
                status: 'in_progress',
                isArchived: false,
                isOverdue: false,
                hasDateConflict: true,
                outOfBoundsTaskCount: 1,
                startDate: '2026-12-01',
                targetDate: '2026-12-15',
                completedAt: null,
                archivedAt: null,
                ownerMembershipId: null,
                owner: null,
                createdByUserId: null,
                project: {
                  id: 'p1',
                  name: 'Core',
                  slug: 'core',
                  visibility: 'public',
                  isArchived: false,
                  myProjectRole: 'lead',
                },
                progress: { totalTaskCount: 2, completedTaskCount: 1, progressPercent: 50 },
                tasks: [],
                createdAt: '2026-12-01T00:00:00.000Z',
                updatedAt: '2026-12-01T00:00:00.000Z',
              },
            ],
            unassignedTasks: [],
            summary: {
              totalMilestones: 1,
              completedMilestones: 0,
              overdueMilestones: 0,
              upcomingMilestones: 1,
              overallProgressPercent: 50,
            },
          },
        },
      };
    }
    if (path.includes('/milestones')) {
      return {
        data: [
          {
            id: 'm1',
            workspaceId: 'ws1',
            projectId: 'p1',
            title: 'Alpha Launch',
            description: null,
            status: 'in_progress',
            isArchived: false,
            isOverdue: false,
            hasDateConflict: false,
            outOfBoundsTaskCount: 0,
            startDate: '2026-12-01',
            targetDate: '2026-12-15',
            completedAt: null,
            archivedAt: null,
            ownerMembershipId: null,
            owner: null,
            createdByUserId: null,
            project: {
              id: 'p1',
              name: 'Core',
              slug: 'core',
              visibility: 'public',
              isArchived: false,
              myProjectRole: 'lead',
            },
            progress: { totalTaskCount: 2, completedTaskCount: 1, progressPercent: 50 },
            createdAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-01T00:00:00.000Z',
          },
        ],
        meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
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

describe('Web Milestones & Calendar pages', () => {
  it('renders CalendarPage with Upcoming Deadlines', async () => {
    renderWithQuery(<CalendarPage workspaceId="ws1" onNavigate={vi.fn()} />);
    expect(await screen.findByText('Upcoming Deadlines')).toBeInTheDocument();
    expect(await screen.findByText('Alpha Milestone')).toBeInTheDocument();
  });

  it('renders MilestonesDirectoryPage with progress', async () => {
    renderWithQuery(<MilestonesDirectoryPage workspaceId="ws1" onNavigate={vi.fn()} />);
    expect(await screen.findByText('Alpha Launch')).toBeInTheDocument();
    expect(await screen.findByText('50%')).toBeInTheDocument();
  });

  it('renders ProjectTimelinePage with date warning badge', async () => {
    renderWithQuery(<ProjectTimelinePage workspaceId="ws1" projectId="p1" onNavigate={vi.fn()} />);
    expect(await screen.findByText('Alpha Launch')).toBeInTheDocument();
    expect(await screen.findByText(/1 date warning/i)).toBeInTheDocument();
  });
});
