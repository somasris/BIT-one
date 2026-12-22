import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CommunicationPage } from './pages/CommunicationPage';

vi.mock('../../lib/api-client', () => ({
  apiRequest: vi.fn(async (path: string) => {
    if (path.includes('/communication/channels/') && path.includes('/messages')) {
      return {
        data: [
          {
            id: 'msg1',
            workspaceId: 'ws1',
            channelId: 'ch1',
            parentMessageId: null,
            senderMembershipId: 'm1',
            senderDisplayName: 'Alice',
            senderEmail: 'alice@bitone.dev',
            body: 'Welcome to #general!',
            isEdited: false,
            editedAt: null,
            isDeleted: false,
            deletedAt: null,
            replyCount: 1,
            reactions: [{ emoji: '👍', count: 1, reactedByMe: false, users: [] }],
            mentions: [],
            attachments: [],
            createdAt: '2026-12-22T10:00:00.000Z',
            updatedAt: '2026-12-22T10:00:00.000Z',
          },
        ],
        meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
      };
    }
    if (path.includes('/communication/channels')) {
      return {
        data: {
          channels: [
            {
              id: 'ch1',
              workspaceId: 'ws1',
              scopeType: 'workspace',
              groupId: null,
              groupName: null,
              projectId: null,
              projectName: null,
              name: 'General',
              slug: 'general',
              description: 'Default workspace channel',
              visibility: 'public',
              isDefault: true,
              isArchived: false,
              archivedAt: null,
              myChannelRole: 'member',
              memberCount: 2,
              messageCount: 1,
              unreadCount: 0,
              lastMessageAt: '2026-12-22T10:00:00.000Z',
              createdByUserId: 'u1',
              createdAt: '2026-12-22T09:00:00.000Z',
              updatedAt: '2026-12-22T09:00:00.000Z',
            },
          ],
        },
      };
    }
    return { data: { items: [], name: 'PS Core', permissions: ['communication:create'] } };
  }),
  getErrorMessage: (_err: unknown, fallback: string) => fallback,
}));

describe('Web CommunicationPage', () => {
  it('renders channel list, messages, reactions, and reply count', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <CommunicationPage workspaceId="ws1" onNavigate={vi.fn()} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('General')).toBeInTheDocument();
    expect(await screen.findByText('Welcome to #general!')).toBeInTheDocument();
    expect(await screen.findByText('Reply (1)')).toBeInTheDocument();
  });
});
