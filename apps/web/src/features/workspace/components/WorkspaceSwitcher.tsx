import { useWorkspaceStore } from '../../../stores/workspace.store';
import { useSwitchWorkspaceMutation, useWorkspacesQuery } from '../hooks';

export interface WorkspaceSwitcherProps {
  onNavigate: (path: string) => void;
}

export function WorkspaceSwitcher({ onNavigate }: WorkspaceSwitcherProps) {
  const { data: workspaces = [], isLoading } = useWorkspacesQuery();
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const switchMutation = useSwitchWorkspaceMutation();

  const handleSelect = async (workspaceId: string) => {
    if (!workspaceId) return;
    await switchMutation.mutateAsync(workspaceId);
    onNavigate(`/workspaces/${workspaceId}`);
  };

  if (isLoading) {
    return <span className="text-xs text-slate-500">Loading workspaces...</span>;
  }

  if (workspaces.length === 0) {
    return (
      <button
        type="button"
        onClick={() => onNavigate('/workspaces/new')}
        className="rounded-md border border-dashed border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
      >
        + Create Workspace
      </button>
    );
  }

  const currentId =
    activeWorkspaceId && workspaces.some((w) => w.id === activeWorkspaceId)
      ? activeWorkspaceId
      : workspaces[0]!.id;

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="workspace-switcher" className="sr-only">
        Active Workspace
      </label>
      <select
        id="workspace-switcher"
        aria-label="Active Workspace"
        value={currentId}
        disabled={switchMutation.isPending}
        onChange={(e) => void handleSelect(e.target.value)}
        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 shadow-sm focus:border-slate-500 focus:outline-none"
      >
        {workspaces.map((ws) => (
          <option key={ws.id} value={ws.id}>
            {ws.name} ({ws.slug})
          </option>
        ))}
      </select>
    </div>
  );
}
