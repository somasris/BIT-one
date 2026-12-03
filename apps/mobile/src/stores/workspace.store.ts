import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import type { WorkspaceSummaryDto } from '@bitone/types';

const ACTIVE_WORKSPACE_KEY = 'bitone.mobile.active_workspace_id';

interface MobileWorkspaceState {
  activeWorkspaceId: string | null;
  activeWorkspace: WorkspaceSummaryDto | null;
  hydrateWorkspaceId: () => Promise<void>;
  setActiveWorkspace: (workspace: WorkspaceSummaryDto | null) => Promise<void>;
  clearWorkspaceContext: () => Promise<void>;
}

export const useMobileWorkspaceStore = create<MobileWorkspaceState>((set) => ({
  activeWorkspaceId: null,
  activeWorkspace: null,
  hydrateWorkspaceId: async () => {
    try {
      const stored = await SecureStore.getItemAsync(ACTIVE_WORKSPACE_KEY);
      set({ activeWorkspaceId: stored ?? null });
    } catch {
      set({ activeWorkspaceId: null });
    }
  },
  setActiveWorkspace: async (workspace) => {
    const nextId = workspace?.id ?? null;
    try {
      if (nextId) {
        await SecureStore.setItemAsync(ACTIVE_WORKSPACE_KEY, nextId);
      } else {
        await SecureStore.deleteItemAsync(ACTIVE_WORKSPACE_KEY);
      }
    } catch {
      // Ignore secure store errors in test/restricted environments
    }
    set({ activeWorkspaceId: nextId, activeWorkspace: workspace });
  },
  clearWorkspaceContext: async () => {
    try {
      await SecureStore.deleteItemAsync(ACTIVE_WORKSPACE_KEY);
    } catch {
      // Ignore deletion errors
    }
    set({ activeWorkspaceId: null, activeWorkspace: null });
  },
}));
