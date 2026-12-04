import { useEffect, useState } from 'react';
import {
  Button,
  ConfirmDialog,
  ErrorState,
  FieldLabel,
  FormSection,
  Input,
  LoadingState,
  PageHeader,
  StatusBadge,
  Textarea,
} from '../../../components/ui';
import { getErrorMessage } from '../../../lib/api-client';
import { Can } from '../../rbac/components/Can';
import {
  useActivateWorkspaceMutation,
  useDeactivateWorkspaceMutation,
  useUpdateWorkspaceMutation,
  useUpdateWorkspaceSettingsMutation,
  useWorkspaceDetailQuery,
} from '../hooks';

export interface WorkspaceSettingsPageProps {
  workspaceId: string;
  onNavigate: (path: string) => void;
}

export function WorkspaceSettingsPage({ workspaceId, onNavigate }: WorkspaceSettingsPageProps) {
  const detailQuery = useWorkspaceDetailQuery(workspaceId);
  const updateWsMutation = useUpdateWorkspaceMutation(workspaceId);
  const updateSettingsMutation = useUpdateWorkspaceSettingsMutation(workspaceId);
  const deactivateMutation = useDeactivateWorkspaceMutation(workspaceId);
  const activateMutation = useActivateWorkspaceMutation(workspaceId);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [allowMemberInvites, setAllowMemberInvites] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  useEffect(() => {
    if (detailQuery.data) {
      setName(detailQuery.data.name);
      setDescription(detailQuery.data.description ?? '');
      setTimezone(detailQuery.data.settings?.timezone ?? 'UTC');
      setAllowMemberInvites(detailQuery.data.settings?.allowMemberInvites ?? false);
    }
  }, [detailQuery.data]);

  if (detailQuery.isLoading) {
    return <LoadingState label="Loading workspace settings..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Unable to load workspace settings"
        message={
          detailQuery.isError ? getErrorMessage(detailQuery.error) : 'Workspace unavailable.'
        }
        onRetry={() => onNavigate('/workspaces')}
      />
    );
  }

  const ws = detailQuery.data;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMessage(null);
    try {
      await updateWsMutation.mutateAsync({ name, description: description || null });
      await updateSettingsMutation.mutateAsync({ timezone, allowMemberInvites });
      setSavedMessage('Workspace settings saved.');
    } catch {
      // Displayed via mutation error state
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Workspace Settings"
        description={`Configure general details, timezone, and lifecycle for ${ws.name}.`}
        breadcrumbs={[
          { label: ws.name, onClick: () => onNavigate(`/workspaces/${workspaceId}`) },
          { label: 'Settings' },
        ]}
        badges={<StatusBadge status={ws.status} />}
      />

      <FormSection
        title="General & Collaboration"
        description="Update workspace identity and member invitation policies."
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {savedMessage ? (
            <div
              role="status"
              className="rounded-lg border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 text-xs font-medium text-[var(--status-success-fg)]"
            >
              {savedMessage}
            </div>
          ) : null}

          <div>
            <FieldLabel htmlFor="settings-name" required>
              Workspace Name
            </FieldLabel>
            <Input
              id="settings-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5"
            />
          </div>

          <div>
            <FieldLabel htmlFor="settings-desc">Description</FieldLabel>
            <Textarea
              id="settings-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5"
            />
          </div>

          <div>
            <FieldLabel htmlFor="settings-tz">Timezone</FieldLabel>
            <Input
              id="settings-tz"
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="mt-1.5"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={allowMemberInvites}
              onChange={(e) => setAllowMemberInvites(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--brand-primary)]"
            />
            <span>Allow standard members to invite collaborators</span>
          </label>

          {(updateWsMutation.isError || updateSettingsMutation.isError) && (
            <p className="text-sm text-[var(--status-danger-fg)]" role="alert">
              {getErrorMessage(updateWsMutation.error ?? updateSettingsMutation.error)}
            </p>
          )}

          <div className="flex justify-end pt-1">
            <Button
              type="submit"
              loading={updateWsMutation.isPending || updateSettingsMutation.isPending}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </FormSection>

      <Can permission="workspace:delete" scopeType="workspace" scopeId={workspaceId}>
        <section className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]/60 p-5">
          <h2 className="text-sm font-semibold text-[var(--status-danger-fg)]">
            Workspace Lifecycle
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Deactivating a workspace blocks member access while preserving audit history.
          </p>
          <div className="mt-4">
            {ws.status === 'active' ? (
              <Button
                variant="danger"
                size="sm"
                loading={deactivateMutation.isPending}
                onClick={() => setConfirmDeactivate(true)}
              >
                Deactivate Workspace
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                loading={activateMutation.isPending}
                onClick={() => void activateMutation.mutateAsync()}
              >
                Reactivate Workspace
              </Button>
            )}
          </div>
        </section>
      </Can>

      <ConfirmDialog
        open={confirmDeactivate}
        title="Deactivate Workspace"
        description={`Are you sure you want to deactivate "${ws.name}"? Members will lose access until it is reactivated.`}
        confirmLabel="Deactivate Workspace"
        loading={deactivateMutation.isPending}
        onCancel={() => setConfirmDeactivate(false)}
        onConfirm={() => {
          void deactivateMutation.mutateAsync().then(() => setConfirmDeactivate(false));
        }}
      />
    </div>
  );
}
