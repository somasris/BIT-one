import { useEffect, useState } from 'react';
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  COMMUNICATION_CHANNEL_SCOPE_TYPES,
} from '@bitone/shared';
import type { CommunicationChannelDto, CommunicationMessageDto } from '@bitone/types';
import {
  Hash,
  Lock,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Send,
  Smile,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  FieldLabel,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { webEnv } from '../../../config/env';
import { useAuthStore } from '../../../stores/auth.store';
import { useGroupsDirectoryQuery, usePeopleDirectoryQuery } from '../../people-groups/hooks';
import { useProjectsQuery } from '../../projects/hooks';
import { useHasPermission } from '../../rbac/hooks';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import {
  useChannelMembersQuery,
  useChannelMessagesQuery,
  useChannelRealtime,
  useChannelsQuery,
  useCreateChannelMutation,
  useDeleteMessageMutation,
  useReactionMutations,
  useSearchMessagesQuery,
  useSendMessageMutation,
  useUpdateMessageMutation,
  useChannelMemberMutations,
} from '../hooks';

export interface CommunicationPageProps {
  workspaceId: string;
  initialChannelId?: string;
  onNavigate: (path: string) => void;
}

const QUICK_EMOJIS = ['👍', '🎉', '❤️', '👀'];

export function CommunicationPage({
  workspaceId,
  initialChannelId,
  onNavigate,
}: CommunicationPageProps) {
  const currentUser = useAuthStore((s) => s.user);
  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const channelsQuery = useChannelsQuery(workspaceId, { includeArchived: false });
  const peopleQuery = usePeopleDirectoryQuery(workspaceId, { status: 'active', limit: 100 });
  const groupsQuery = useGroupsDirectoryQuery(workspaceId, { limit: 100 });
  const projectsQuery = useProjectsQuery(workspaceId, { limit: 100 });

  const canManageChannels = useHasPermission('communication:manage_channels', 'workspace', workspaceId);
  const canCreateMsg = useHasPermission('communication:create', 'workspace', workspaceId);

  const [selectedChannelId, setSelectedChannelId] = useState(initialChannelId ?? '');
  const [rightPanel, setRightPanel] = useState<'none' | 'thread' | 'members' | 'search'>('none');
  const [threadParent, setThreadParent] = useState<CommunicationMessageDto | null>(null);
  const [showCreateChannel, setShowCreateChannel] = useState(false);

  // Create channel form
  const [chName, setChName] = useState('');
  const [chDesc, setChDesc] = useState('');
  const [chScope, setChScope] = useState<'workspace' | 'group' | 'project'>('workspace');
  const [chGroupId, setChGroupId] = useState('');
  const [chProjectId, setChProjectId] = useState('');
  const [chVisibility, setChVisibility] = useState<'public' | 'private'>('public');
  const [chError, setChError] = useState<string | null>(null);

  // Message composer
  const [msgBody, setMsgBody] = useState('');
  const [mentionId, setMentionId] = useState('');
  const [selectedMentions, setSelectedMentions] = useState<string[]>([]);
  const [pendingAttachment, setPendingAttachment] = useState<{
    fileName: string;
    mimeType: (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number];
    contentBase64: string;
  } | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [addMemberId, setAddMemberId] = useState('');

  const channels = channelsQuery.data ?? [];

  useEffect(() => {
    if (!selectedChannelId && channels.length > 0) {
      setSelectedChannelId(channels[0]!.id);
    }
  }, [channels, selectedChannelId]);

  const activeChannel: CommunicationChannelDto | undefined = channels.find(
    (c) => c.id === selectedChannelId,
  );

  useChannelRealtime(workspaceId, selectedChannelId);

  const messagesQuery = useChannelMessagesQuery(workspaceId, selectedChannelId, { limit: 50 });
  const threadQuery = useChannelMessagesQuery(
    workspaceId,
    selectedChannelId,
    { parentMessageId: threadParent?.id, limit: 50 },
  );
  const membersQuery = useChannelMembersQuery(
    workspaceId,
    selectedChannelId,
    rightPanel === 'members',
  );
  const searchResultsQuery = useSearchMessagesQuery(
    workspaceId,
    { q: searchQuery, channelId: selectedChannelId || undefined, page: 1, limit: 20 },
    rightPanel === 'search' && searchQuery.trim().length > 0,
  );

  const createChannelMutation = useCreateChannelMutation(workspaceId);
  const sendMutation = useSendMessageMutation(workspaceId, selectedChannelId);
  const updateMsgMutation = useUpdateMessageMutation(workspaceId, selectedChannelId);
  const deleteMsgMutation = useDeleteMessageMutation(workspaceId, selectedChannelId);
  const reactionMutations = useReactionMutations(workspaceId, selectedChannelId);
  const memberMutations = useChannelMemberMutations(workspaceId, selectedChannelId);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!(ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const base64 = res.includes(',') ? res.split(',')[1]! : res;
      setPendingAttachment({
        fileName: file.name,
        mimeType: file.type as (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number],
        contentBase64: base64,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    setChError(null);
    try {
      const created = await createChannelMutation.mutateAsync({
        name: chName,
        description: chDesc || null,
        scopeType: chScope,
        groupId: chScope === 'group' ? chGroupId : null,
        projectId: chScope === 'project' ? chProjectId : null,
        visibility: chVisibility,
      });
      setSelectedChannelId(created.id);
      setChName('');
      setChDesc('');
      setShowCreateChannel(false);
    } catch (err) {
      setChError(getErrorMessage(err, 'Failed to create channel.'));
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChannelId || (!msgBody.trim() && !pendingAttachment)) return;
    await sendMutation.mutateAsync({
      body: msgBody.trim(),
      mentionedMembershipIds: selectedMentions,
      attachments: pendingAttachment ? [pendingAttachment] : undefined,
    });
    setMsgBody('');
    setSelectedMentions([]);
    setPendingAttachment(null);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChannelId || !threadParent || !replyBody.trim()) return;
    await sendMutation.mutateAsync({
      body: replyBody.trim(),
      parentMessageId: threadParent.id,
    });
    setReplyBody('');
  };

  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  return (
    <div className="space-y-4">
      <PageHeader
        title="Communication"
        description="Real-time workspace, group, and project channels."
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Communication' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Search className="h-3.5 w-3.5" />}
              onClick={() => setRightPanel((p) => (p === 'search' ? 'none' : 'search'))}
            >
              Search
            </Button>
            {canManageChannels ? (
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setShowCreateChannel((v) => !v)}
              >
                New Channel
              </Button>
            ) : null}
          </div>
        }
      />

      {showCreateChannel ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Create Communication Channel</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleCreateChannel(e)} className="space-y-3">
              {chError ? <ErrorState message={chError} /> : null}
              <div className="grid gap-3 md:grid-cols-3">
                <div>
                  <FieldLabel>Name</FieldLabel>
                  <Input
                    value={chName}
                    onChange={(e) => setChName(e.target.value)}
                    required
                    placeholder="engineering-updates"
                    className="mt-1"
                  />
                </div>
                <div>
                  <FieldLabel>Scope</FieldLabel>
                  <Select
                    value={chScope}
                    onChange={(e) =>
                      setChScope(e.target.value as 'workspace' | 'group' | 'project')
                    }
                    className="mt-1"
                  >
                    {COMMUNICATION_CHANNEL_SCOPE_TYPES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <FieldLabel>Visibility</FieldLabel>
                  <Select
                    value={chVisibility}
                    onChange={(e) => setChVisibility(e.target.value as 'public' | 'private')}
                    className="mt-1"
                  >
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                  </Select>
                </div>
              </div>
              {chScope === 'group' ? (
                <Select value={chGroupId} onChange={(e) => setChGroupId(e.target.value)} required>
                  <option value="">Select group...</option>
                  {(groupsQuery.data?.items ?? []).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </Select>
              ) : null}
              {chScope === 'project' ? (
                <Select value={chProjectId} onChange={(e) => setChProjectId(e.target.value)} required>
                  <option value="">Select project...</option>
                  {(projectsQuery.data?.items ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              ) : null}
              <Input
                value={chDesc}
                onChange={(e) => setChDesc(e.target.value)}
                placeholder="Optional description..."
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowCreateChannel(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={createChannelMutation.isPending}>
                  Create Channel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: Channel List */}
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
              Channels ({channels.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {channelsQuery.isLoading ? (
              <LoadingSkeleton rows={4} />
            ) : channels.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No channels available.</p>
            ) : (
              channels.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedChannelId(c.id);
                    setThreadParent(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs cursor-pointer ${
                    c.id === selectedChannelId
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    {c.visibility === 'private' ? (
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Hash className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="truncate">{c.name}</span>
                  </span>
                  {c.unreadCount > 0 ? <Badge variant="info">{c.unreadCount}</Badge> : null}
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {/* Center: Conversation */}
        <Card className={rightPanel === 'none' ? 'lg:col-span-9' : 'lg:col-span-6'}>
          {!activeChannel ? (
            <CardContent className="py-12">
              <EmptyState
                icon={<MessageSquare className="h-8 w-8" />}
                title="Select a channel"
                description="Choose a workspace, group, or project channel to start collaborating."
              />
            </CardContent>
          ) : (
            <>
              <CardHeader className="flex flex-row items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <span>#{activeChannel.name}</span>
                    <Badge variant="neutral">{activeChannel.scopeType}</Badge>
                    {activeChannel.visibility === 'private' ? (
                      <Badge variant="warning">Private</Badge>
                    ) : null}
                  </CardTitle>
                  {activeChannel.description ? (
                    <p className="text-xs text-[var(--text-muted)]">{activeChannel.description}</p>
                  ) : null}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Users className="h-3.5 w-3.5" />}
                  onClick={() => setRightPanel((p) => (p === 'members' ? 'none' : 'members'))}
                >
                  Members
                </Button>
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                <div className="max-h-[440px] space-y-3 overflow-y-auto pr-1">
                  {messagesQuery.isLoading ? (
                    <LoadingSkeleton rows={4} />
                  ) : (messagesQuery.data?.items ?? []).length === 0 ? (
                    <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                      No messages yet. Say hello!
                    </p>
                  ) : (
                    messagesQuery.data!.items.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-lg border border-[var(--border-subtle)] p-3 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {m.senderDisplayName}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {new Date(m.createdAt).toLocaleString()}
                            </span>
                            {m.isEdited ? (
                              <span className="text-[10px] text-[var(--text-muted)]">(edited)</span>
                            ) : null}
                          </div>
                          {!m.isDeleted ? (
                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setThreadParent(m);
                                  setRightPanel('thread');
                                }}
                              >
                                Reply ({m.replyCount})
                              </Button>
                              {m.senderEmail === currentUser?.email ? (
                                <>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setEditingMsgId(m.id);
                                      setEditingBody(m.body);
                                    }}
                                  >
                                    Edit
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => void deleteMsgMutation.mutateAsync(m.id)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-red-500" />
                                  </Button>
                                </>
                              ) : null}
                            </div>
                          ) : null}
                        </div>

                        {editingMsgId === m.id ? (
                          <div className="flex gap-2">
                            <Input
                              value={editingBody}
                              onChange={(e) => setEditingBody(e.target.value)}
                            />
                            <Button
                              size="sm"
                              onClick={() => {
                                void updateMsgMutation
                                  .mutateAsync({ messageId: m.id, input: { body: editingBody } })
                                  .then(() => setEditingMsgId(null));
                              }}
                            >
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingMsgId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <p className="whitespace-pre-wrap text-sm text-[var(--text-primary)]">
                            {m.body}
                          </p>
                        )}

                        {m.mentions.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {m.mentions.map((mn) => (
                              <Badge key={mn.membershipId} variant="info">
                                @{mn.displayName}
                              </Badge>
                            ))}
                          </div>
                        ) : null}

                        {m.attachments.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {m.attachments.map((att) => (
                              <a
                                key={att.id}
                                href={`${webEnv.VITE_API_URL}${att.downloadUrl}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] px-2 py-1 text-[11px] hover:bg-[var(--bg-hover)]"
                              >
                                <Paperclip className="h-3 w-3" />
                                {att.fileName}
                              </a>
                            ))}
                          </div>
                        ) : null}

                        {!m.isDeleted ? (
                          <div className="flex flex-wrap items-center gap-1 pt-1">
                            {m.reactions.map((r) => (
                              <button
                                key={r.emoji}
                                type="button"
                                onClick={() => {
                                  if (r.reactedByMe) {
                                    void reactionMutations.remove.mutateAsync({
                                      messageId: m.id,
                                      emoji: r.emoji,
                                    });
                                  } else {
                                    void reactionMutations.add.mutateAsync({
                                      messageId: m.id,
                                      emoji: r.emoji,
                                    });
                                  }
                                }}
                                className={`rounded-full border px-2 py-0.5 text-[11px] cursor-pointer ${
                                  r.reactedByMe
                                    ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]'
                                    : 'border-[var(--border-subtle)]'
                                }`}
                              >
                                {r.emoji} {r.count}
                              </button>
                            ))}
                            {QUICK_EMOJIS.filter(
                              (e) => !m.reactions.some((r) => r.emoji === e),
                            ).map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() =>
                                  void reactionMutations.add.mutateAsync({
                                    messageId: m.id,
                                    emoji,
                                  })
                                }
                                className="rounded px-1.5 py-0.5 text-[11px] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] cursor-pointer"
                                title={`React with ${emoji}`}
                              >
                                <Smile className="inline h-3 w-3 mr-0.5" />
                                {emoji}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>

                {canCreateMsg && !activeChannel.isArchived ? (
                  <form onSubmit={(e) => void handleSendMessage(e)} className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                    <Textarea
                      value={msgBody}
                      onChange={(e) => setMsgBody(e.target.value)}
                      rows={2}
                      placeholder={`Message #${activeChannel.name}...`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          value={mentionId}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val && !selectedMentions.includes(val)) {
                              setSelectedMentions((prev) => [...prev, val]);
                            }
                            setMentionId('');
                          }}
                          className="w-44"
                        >
                          <option value="">@ Mention member...</option>
                          {(peopleQuery.data?.items ?? []).map((p) => (
                            <option key={p.membershipId} value={p.membershipId}>
                              {p.displayName}
                            </option>
                          ))}
                        </Select>
                        <label className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs cursor-pointer hover:bg-[var(--bg-hover)]">
                          <Paperclip className="h-3.5 w-3.5" />
                          <span>{pendingAttachment ? pendingAttachment.fileName : 'Attach'}</span>
                          <input type="file" className="hidden" onChange={handleFileChange} />
                        </label>
                      </div>
                      <Button
                        type="submit"
                        size="sm"
                        leftIcon={<Send className="h-3.5 w-3.5" />}
                        loading={sendMutation.isPending}
                      >
                        Send
                      </Button>
                    </div>
                  </form>
                ) : null}
              </CardContent>
            </>
          )}
        </Card>

        {/* Right Panel: Thread / Members / Search */}
        {rightPanel !== 'none' ? (
          <Card className="lg:col-span-3">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs uppercase tracking-wider">
                {rightPanel === 'thread'
                  ? 'Thread'
                  : rightPanel === 'members'
                    ? 'Channel Members'
                    : 'Search Messages'}
              </CardTitle>
              <Button size="sm" variant="ghost" onClick={() => setRightPanel('none')}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {rightPanel === 'thread' && threadParent ? (
                <>
                  <div className="rounded bg-[var(--bg-app)] p-2">
                    <p className="font-semibold">{threadParent.senderDisplayName}</p>
                    <p>{threadParent.body}</p>
                  </div>
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {(threadQuery.data?.items ?? []).map((r) => (
                      <div key={r.id} className="rounded border border-[var(--border-subtle)] p-2">
                        <p className="font-semibold">{r.senderDisplayName}</p>
                        <p>{r.body}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={(e) => void handleSendReply(e)} className="space-y-2">
                    <Input
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder="Reply in thread..."
                    />
                    <Button type="submit" size="sm" className="w-full">
                      Send Reply
                    </Button>
                  </form>
                </>
              ) : null}

              {rightPanel === 'members' ? (
                <>
                  {(membersQuery.data ?? []).map((mem) => (
                    <div key={mem.id} className="flex items-center justify-between">
                      <span>{mem.displayName}</span>
                      <Badge variant="neutral">{mem.role}</Badge>
                    </div>
                  ))}
                  {activeChannel?.visibility === 'private' ? (
                    <div className="flex gap-1 pt-2">
                      <Select value={addMemberId} onChange={(e) => setAddMemberId(e.target.value)}>
                        <option value="">Add member...</option>
                        {(peopleQuery.data?.items ?? []).map((p) => (
                          <option key={p.membershipId} value={p.membershipId}>
                            {p.displayName}
                          </option>
                        ))}
                      </Select>
                      <Button
                        size="sm"
                        onClick={() => {
                          if (addMemberId) {
                            void memberMutations.add
                              .mutateAsync({ membershipId: addMemberId, role: 'member' })
                              .then(() => setAddMemberId(''));
                          }
                        }}
                      >
                        Add
                      </Button>
                    </div>
                  ) : null}
                </>
              ) : null}

              {rightPanel === 'search' ? (
                <>
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search accessible messages..."
                  />
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {(searchResultsQuery.data?.items ?? []).map((m) => (
                      <div key={m.id} className="rounded border border-[var(--border-subtle)] p-2">
                        <p className="font-semibold">{m.senderDisplayName}</p>
                        <p>{m.body}</p>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
