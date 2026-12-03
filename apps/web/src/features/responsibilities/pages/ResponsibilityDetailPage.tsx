import { useState, type FormEvent } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/FeedbackStates';
import { getErrorMessage } from '../../../lib/api-client';
import { usePeopleDirectoryQuery } from '../../people-groups/hooks';
import { Can } from '../../rbac/components/Can';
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
    return (
      <main className="mx-auto max-w-4xl p-6">
        <LoadingState label="Loading responsibility..." />
      </main>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <ErrorState
          title="Could not load responsibility"
          message={getErrorMessage(detailQuery.error)}
          onRetry={() => void detailQuery.refetch()}
        />
      </main>
    );
  }

  const resp = detailQuery.data.responsibility;
  const members = peopleQuery.data?.items ?? [];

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
    <main className="mx-auto max-w-4xl space-y-6 p-6 text-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{resp.name}</h1>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              {resp.category}
            </span>
            <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
              {resp.scopeType === 'group' && resp.scopeName
                ? `Group: ${resp.scopeName}`
                : 'Workspace'}
            </span>
            <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
              {resp.status}
            </span>
          </div>
          {resp.description && <p className="text-sm text-slate-600">{resp.description}</p>}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate(`/workspaces/${workspaceId}/responsibilities`)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Back
          </button>
          <Can permission="responsibility:assign" scopeType="workspace" scopeId={workspaceId}>
            {resp.status !== 'archived' ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(`/workspaces/${workspaceId}/responsibilities/${resp.id}/edit`)
                  }
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={archiveMutation.isPending}
                  onClick={() => void archiveMutation.mutateAsync()}
                  className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  Archive
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={unarchiveMutation.isPending}
                onClick={() => void unarchiveMutation.mutateAsync()}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                Unarchive
              </button>
            )}
          </Can>
        </div>
      </div>

      <Can permission="responsibility:assign" scopeType="workspace" scopeId={workspaceId}>
        {resp.status === 'active' && (
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Assign Member</h2>
            <form onSubmit={(e) => void handleAssign(e)} className="mt-3 grid gap-3 sm:grid-cols-4">
              <select
                required
                value={selectedMembershipId}
                onChange={(e) => setSelectedMembershipId(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm sm:col-span-2"
              >
                <option value="">Select workspace member...</option>
                {members.map((m) => (
                  <option key={m.membershipId} value={m.membershipId}>
                    {m.displayName} ({m.email})
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={isInCharge}
                  onChange={(e) => setIsInCharge(e.target.checked)}
                />
                Mark as In-Charge
              </label>
              <button
                type="submit"
                disabled={assignMutation.isPending}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {assignMutation.isPending ? 'Assigning...' : 'Assign'}
              </button>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional assignment notes..."
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm sm:col-span-4"
              />
            </form>
            {assignMutation.isError && (
              <p className="mt-2 text-xs text-red-700">{getErrorMessage(assignMutation.error)}</p>
            )}
          </section>
        )}
      </Can>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Assignments</h2>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={includeHistory}
              onChange={(e) => setIncludeHistory(e.target.checked)}
            />
            Include ended &amp; transferred history
          </label>
        </div>

        {assignmentsQuery.isLoading && <LoadingState label="Loading assignments..." />}

        {assignmentsQuery.data && assignmentsQuery.data.items.length === 0 && (
          <EmptyState
            title="No assignments"
            description="No members are currently assigned to this responsibility."
          />
        )}

        {assignmentsQuery.data && assignmentsQuery.data.items.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {assignmentsQuery.data.items.map((a) => (
              <li key={a.id} className="space-y-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`/workspaces/${workspaceId}/people/${a.membershipId}`)
                      }
                      className="text-sm font-semibold text-slate-900 hover:underline"
                    >
                      {a.displayName}
                    </button>
                    {a.isInCharge && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                        In-Charge
                      </span>
                    )}
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                      {a.status}
                    </span>
                    {a.membershipStatus === 'suspended' && (
                      <span className="rounded bg-red-100 px-2 py-0.5 text-xs text-red-700">
                        Member Suspended
                      </span>
                    )}
                  </div>

                  <Can
                    permission="responsibility:assign"
                    scopeType="workspace"
                    scopeId={workspaceId}
                  >
                    {(a.status === 'active' || a.status === 'scheduled') &&
                      resp.status === 'active' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setTransferringAssignmentId(a.id);
                              setTransferTargetId('');
                            }}
                            className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            Transfer
                          </button>
                          <button
                            type="button"
                            disabled={endMutation.isPending}
                            onClick={() =>
                              void endMutation.mutateAsync({
                                assignmentId: a.id,
                                body: { reason: 'manual_end' },
                              })
                            }
                            className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                          >
                            End
                          </button>
                        </div>
                      )}
                  </Can>
                </div>

                {a.notes && <p className="text-xs text-slate-600">{a.notes}</p>}
                {a.endReason && <p className="text-xs text-slate-500">End reason: {a.endReason}</p>}

                {transferringAssignmentId === a.id && (
                  <form
                    onSubmit={(e) => void handleTransfer(e)}
                    className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-slate-50 p-2"
                  >
                    <select
                      required
                      value={transferTargetId}
                      onChange={(e) => setTransferTargetId(e.target.value)}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="">Transfer to member...</option>
                      {members
                        .filter((m) => m.membershipId !== a.membershipId)
                        .map((m) => (
                          <option key={m.membershipId} value={m.membershipId}>
                            {m.displayName}
                          </option>
                        ))}
                    </select>
                    <button
                      type="submit"
                      disabled={transferMutation.isPending}
                      className="rounded bg-slate-900 px-2 py-1 text-xs font-medium text-white"
                    >
                      Confirm Transfer
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransferringAssignmentId(null)}
                      className="rounded border border-slate-300 px-2 py-1 text-xs"
                    >
                      Cancel
                    </button>
                    {transferMutation.isError && (
                      <span className="text-xs text-red-700">
                        {getErrorMessage(transferMutation.error)}
                      </span>
                    )}
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
