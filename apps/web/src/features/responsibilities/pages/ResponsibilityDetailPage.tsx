import { useState, type FormEvent } from 'react';
import { Archive, ArchiveRestore, ArrowRightLeft, Info, Pencil, UserPlus } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FieldLabel,
  FormSection,
  Input,
  LoadingState,
  PageHeader,
  Select,
  StatusBadge,
  UserAvatar,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { usePeopleDirectoryQuery } from '../../people-groups/hooks';
import { Can } from '../../rbac/components/Can';
import { useWorkspaceDetailQuery } from '../../workspace/hooks';
import {
  useArchiveResponsibilityMutation,
  useAssignResponsibilityMutation,
  useEndResponsibilityAssignmentMutation,
  useResponsibilityAssignmentsQuery,
  useResponsibilityDetailQuery,
  useTransferResponsibilityMutation,
  useUnarchiveResponsibilityMutation,
} from '../hooks';

export interface ResponsibilityDetailPageProps {
  workspaceId: string;
  responsibilityId: string;
  onNavigate: (path: string) => void;
}

export function ResponsibilityDetailPage({
  workspaceId,
  responsibilityId,
  onNavigate,
}: ResponsibilityDetailPageProps) {
  const [includeHistory, setIncludeHistory] = useState(false);
  const [selectedMembershipId, setSelectedMembershipId] = useState('');
  const [isInCharge, setIsInCharge] = useState(false);
  const [notes, setNotes] = useState('');

  const [transferringAssignmentId, setTransferringAssignmentId] = useState<string | null>(null);
  const [transferTargetId, setTransferTargetId] = useState('');
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [assignmentToEnd, setAssignmentToEnd] = useState<{ id: string; name: string } | null>(null);

  const wsQuery = useWorkspaceDetailQuery(workspaceId);
  const detailQuery = useResponsibilityDetailQuery(workspaceId, responsibilityId);
  const assignmentsQuery = useResponsibilityAssignmentsQuery(
    workspaceId,
    responsibilityId,
    includeHistory,
  );
  const peopleQuery = usePeopleDirectoryQuery(workspaceId, { status: 'active', limit: 100 });

  const archiveMutation = useArchiveResponsibilityMutation(workspaceId, responsibilityId);
  const unarchiveMutation = useUnarchiveResponsibilityMutation(workspaceId, responsibilityId);
  const assignMutation = useAssignResponsibilityMutation(workspaceId, responsibilityId);
  const transferMutation = useTransferResponsibilityMutation(workspaceId, responsibilityId);
  const endMutation = useEndResponsibilityAssignmentMutation(workspaceId, responsibilityId);

  if (detailQuery.isLoading) {
    return <LoadingState label="Loading responsibility..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Could not load responsibility"
        message={getErrorMessage(detailQuery.error)}
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const resp = detailQuery.data.responsibility;
  const members = peopleQuery.data?.items ?? [];
  const workspaceName = wsQuery.data?.name ?? 'Workspace';

  const handleAssign = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedMembershipId) return;
    await assignMutation.mutateAsync({
      membershipId: selectedMembershipId,
      isInCharge,
      notes: notes.trim() || null,
    });
    setSelectedMembershipId('');
    setIsInCharge(false);
    setNotes('');
  };

  const handleTransfer = async (e: FormEvent) => {
    e.preventDefault();
    if (!transferringAssignmentId || !transferTargetId) return;
    await transferMutation.mutateAsync({
      assignmentId: transferringAssignmentId,
      body: { targetMembershipId: transferTargetId },
    });
    setTransferringAssignmentId(null);
    setTransferTargetId('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={resp.name}
        description={resp.description ?? undefined}
        breadcrumbs={[
          { label: workspaceName, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          {
            label: 'Responsibilities',
            onClick: () => onNavigate(`/workspaces/${workspaceId}/responsibilities`),
          },
          { label: 'Details' },
        ]}
        badges={
          <>
            <Badge variant="neutral">{resp.category}</Badge>
            <Badge variant={resp.scopeType === 'group' ? 'brand' : 'neutral'}>
              {resp.scopeType === 'group' && resp.scopeName
                ? `Group: ${resp.scopeName}`
                : 'Workspace'}
            </Badge>
            <StatusBadge status={resp.status} />
          </>
        }
        actions={
          <Can permission="responsibility:assign" scopeType="workspace" scopeId={workspaceId}>
            {resp.status !== 'archived' ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() =>
                    onNavigate(`/workspaces/${workspaceId}/responsibilities/${resp.id}/edit`)
                  }
                >
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Archive className="h-3.5 w-3.5" />}
                  className="text-[var(--status-danger-fg)] border-[var(--status-danger-border)] hover:bg-[var(--status-danger-bg)]"
                  loading={archiveMutation.isPending}
                  onClick={() => setConfirmArchive(true)}
                >
                  Archive
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                leftIcon={<ArchiveRestore className="h-3.5 w-3.5" />}
                loading={unarchiveMutation.isPending}
                onClick={() => void unarchiveMutation.mutateAsync()}
              >
                Unarchive
              </Button>
            )}
          </Can>
        }
      />

      {/* In-Charge Clarification Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--status-info-border)] bg-[var(--status-info-bg)]/60 px-4 py-3 text-xs text-[var(--status-info-fg)]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <strong>Operational Accountability:</strong> The In-Charge designation identifies the
          primary operational lead for this responsibility and does not grant workspace Admin or
          RBAC privileges.
        </p>
      </div>

      <Can permission="responsibility:assign" scopeType="workspace" scopeId={workspaceId}>
        {resp.status === 'active' && (
          <FormSection
            title="Assign Member"
            description="Assign a workspace member to this responsibility and optionally mark them In-Charge."
          >
            <form onSubmit={(e) => void handleAssign(e)} className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="assign-member-select">Member</FieldLabel>
                <Select
                  id="assign-member-select"
                  required
                  value={selectedMembershipId}
                  onChange={(e) => setSelectedMembershipId(e.target.value)}
                  className="mt-1.5"
                >
                  <option value="">Select workspace member...</option>
                  {members.map((m) => (
                    <option key={m.membershipId} value={m.membershipId}>
                      {m.displayName} ({m.email})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isInCharge}
                    onChange={(e) => setIsInCharge(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--brand-primary)]"
                  />
                  <span>Mark as In-Charge</span>
                </label>
              </div>
              <div className="flex items-end">
                <Button
                  type="submit"
                  leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                  loading={assignMutation.isPending}
                  className="w-full"
                >
                  {assignMutation.isPending ? 'Assigning...' : 'Assign'}
                </Button>
              </div>
              <div className="sm:col-span-4">
                <Input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional assignment notes..."
                />
              </div>
            </form>
            {assignMutation.isError && (
              <p className="text-xs text-[var(--status-danger-fg)]" role="alert">
                {getErrorMessage(assignMutation.error)}
              </p>
            )}
          </FormSection>
        )}
      </Can>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Assignments</CardTitle>
            <CardDescription>
              {resp.activeAssigneeCount} active{' '}
              {resp.activeAssigneeCount === 1 ? 'assignee' : 'assignees'}
            </CardDescription>
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={includeHistory}
              onChange={(e) => setIncludeHistory(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-[var(--border-strong)] accent-[var(--brand-primary)]"
            />
            <span>Include ended &amp; transferred history</span>
          </label>
        </CardHeader>

        <CardContent>
          {assignmentsQuery.isLoading ? (
            <LoadingState label="Loading assignments..." />
          ) : assignmentsQuery.data && assignmentsQuery.data.items.length === 0 ? (
            <EmptyState
              title="No assignments"
              description="No members are currently assigned to this responsibility."
            />
          ) : assignmentsQuery.data && assignmentsQuery.data.items.length > 0 ? (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {assignmentsQuery.data.items.map((a) => (
                <li key={a.id} className="space-y-2 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <UserAvatar name={a.displayName} size="sm" />
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(`/workspaces/${workspaceId}/people/${a.membershipId}`)
                        }
                        className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline cursor-pointer"
                      >
                        {a.displayName}
                      </button>
                      {a.isInCharge ? <Badge variant="info">In-Charge</Badge> : null}
                      <StatusBadge status={a.status} />
                      {a.membershipStatus === 'suspended' ? (
                        <Badge variant="danger">Member Suspended</Badge>
                      ) : null}
                    </div>

                    <Can
                      permission="responsibility:assign"
                      scopeType="workspace"
                      scopeId={workspaceId}
                    >
                      {(a.status === 'active' || a.status === 'scheduled') &&
                        resp.status === 'active' && (
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              leftIcon={<ArrowRightLeft className="h-3 w-3" />}
                              onClick={() => {
                                setTransferringAssignmentId(a.id);
                                setTransferTargetId('');
                              }}
                            >
                              Transfer
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)]"
                              disabled={endMutation.isPending}
                              onClick={() =>
                                setAssignmentToEnd({ id: a.id, name: a.displayName })
                              }
                            >
                              End
                            </Button>
                          </div>
                        )}
                    </Can>
                  </div>

                  {a.notes ? (
                    <p className="pl-9 text-xs text-[var(--text-secondary)]">{a.notes}</p>
                  ) : null}
                  {a.endReason ? (
                    <p className="pl-9 text-xs text-[var(--text-muted)]">
                      End reason: {a.endReason}
                    </p>
                  ) : null}

                  {transferringAssignmentId === a.id && (
                    <form
                      onSubmit={(e) => void handleTransfer(e)}
                      className="ml-9 mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-2.5"
                    >
                      <Select
                        required
                        value={transferTargetId}
                        onChange={(e) => setTransferTargetId(e.target.value)}
                        className="h-8 w-auto min-w-[200px] text-xs"
                      >
                        <option value="">Transfer to member...</option>
                        {members
                          .filter((m) => m.membershipId !== a.membershipId)
                          .map((m) => (
                            <option key={m.membershipId} value={m.membershipId}>
                              {m.displayName}
                            </option>
                          ))}
                      </Select>
                      <Button type="submit" size="sm" loading={transferMutation.isPending}>
                        Confirm Transfer
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setTransferringAssignmentId(null)}
                      >
                        Cancel
                      </Button>
                      {transferMutation.isError && (
                        <span className="text-xs text-[var(--status-danger-fg)]">
                          {getErrorMessage(transferMutation.error)}
                        </span>
                      )}
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmArchive}
        title="Archive Responsibility"
        description={`Archive "${resp.name}"? Active assignments will be preserved as read-only until unarchived.`}
        confirmLabel="Archive Responsibility"
        loading={archiveMutation.isPending}
        onCancel={() => setConfirmArchive(false)}
        onConfirm={() => {
          void archiveMutation.mutateAsync().then(() => setConfirmArchive(false));
        }}
      />

      <ConfirmDialog
        open={Boolean(assignmentToEnd)}
        title="End Assignment"
        description={`End ${assignmentToEnd?.name ?? 'this member'}'s active assignment to "${resp.name}"?`}
        confirmLabel="End Assignment"
        loading={endMutation.isPending}
        onCancel={() => setAssignmentToEnd(null)}
        onConfirm={() => {
          if (!assignmentToEnd) return;
          void endMutation
            .mutateAsync({
              assignmentId: assignmentToEnd.id,
              body: { reason: 'manual_end' },
            })
            .then(() => setAssignmentToEnd(null));
        }}
      />
    </div>
  );
}
