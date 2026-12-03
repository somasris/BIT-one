import { create } from 'zustand';
import type { WorkspaceSummaryDto } from '@bitone/types';

const ACTIVE_WORKSPACE_STORAGE_KEY = 'bitone.activeWorkspaceId';

function readStoredWorkspaceId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_WORKSPACE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredWorkspaceId(workspaceId: string | null): void {
  try {
    if (workspaceId) {
      window.localStorage.setItem(ACTIVE_WORKSPACE_STORAGE_KEY, workspaceId);
    } else {
      window.localStorage.removeItem(ACTIVE_WORKSPACE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

interface WorkspaceState {
  activeWorkspaceId: string | null;
  activeWorkspace: WorkspaceSummaryDto | null;
  setActiveWorkspace: (workspace: WorkspaceSummaryDto | null) => void;
  setActiveWorkspaceId: (workspaceId: string | null) => void;
  clearWorkspaceContext: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  activeWorkspaceId: readStoredWorkspaceId(),
  activeWorkspace: null,
  setActiveWorkspace: (workspace) => {
    const nextId = workspace?.id ?? null;
    writeStoredWorkspaceId(nextId);
    set({ activeWorkspaceId: nextId, activeWorkspace: workspace });
  },
  setActiveWorkspaceId: (workspaceId) => {
    writeStoredWorkspaceId(workspaceId);
    set((state) => ({
      activeWorkspaceId: workspaceId,
      activeWorkspace:
        workspaceId && state.activeWorkspace?.id === workspaceId ? state.activeWorkspace : null,
    }));
  },
  clearWorkspaceContext: () => {
    writeStoredWorkspaceId(null);
    set({ activeWorkspaceId: null, activeWorkspace: null });
  },
}));
