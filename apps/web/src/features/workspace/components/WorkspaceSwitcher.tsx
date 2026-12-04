import { Building2, Plus } from 'lucide-react';
import { useWorkspaceStore } from '../../../stores/workspace.store';
import { useSwitchWorkspaceMutation, useWorkspacesQuery } from '../hooks';

export interface WorkspaceSwitcherProps {
  onNavigate: (path: string) => void;
  compact?: boolean;
}

export function WorkspaceSwitcher({ onNavigate, compact = false }: WorkspaceSwitcherProps) {
  const { data: workspaces = [], isLoading } = useWorkspacesQuery();
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const switchMutation = useSwitchWorkspaceMutation();

  const handleSelect = async (workspaceId: string) => {
    if (!workspaceId) return;
    await switchMutation.mutateAsync(workspaceId);
    onNavigate(`/workspaces/${workspaceId}`);
  };

  if (isLoading) {
    return (
      <div className="h-9 w-full animate-pulse rounded-lg bg-[var(--bg-surface-muted)]" />
    );
  }

  if (workspaces.length === 0) {
    return (
      <button
        type="button"
        onClick={() => onNavigate('/workspaces/new')}
        className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--border-strong)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" />
        {!compact ? <span>Create Workspace</span> : null}
      </button>
    );
  }

  const currentId =
    activeWorkspaceId && workspaces.some((w) => w.id === activeWorkspaceId)
      ? activeWorkspaceId
      : workspaces[0]!.id;

  return (
    <div className="relative flex items-center">
      <Building2
        aria-hidden="true"
        className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--text-muted)]"
      />
      <label htmlFor="workspace-switcher" className="sr-only">
        Active Workspace
      </label>
      <select
        id="workspace-switcher"
        aria-label="Active Workspace"
        value={currentId}
        disabled={switchMutation.isPending}
        onChange={(e) => void handleSelect(e.target.value)}
        className="h-9 w-full appearance-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/70 pl-8 pr-7 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/20 cursor-pointer truncate"
      >
        {workspaces.map((ws) => (
          <option key={ws.id} value={ws.id}>
            {ws.name} ({ws.slug})
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 text-[10px] text-[var(--text-muted)]"
      >
        ▾
      </span>
    </div>
  );
}
