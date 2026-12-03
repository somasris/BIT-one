import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn().mockResolvedValue(null),
  setItemAsync: vi.fn().mockResolvedValue(undefined),
  deleteItemAsync: vi.fn().mockResolvedValue(undefined),
}));

import { useMobileWorkspaceStore } from '../../stores/workspace.store';
import { mobileWorkspaceKeys } from './hooks';

describe('@bitone/mobile workspace store and query keys', () => {
  beforeEach(async () => {
    await useMobileWorkspaceStore.getState().clearWorkspaceContext();
  });

  it('sets and clears active workspace context cleanly', async () => {
    const ws = {
      id: 'ws-1',
      name: 'PS Core',
      slug: 'ps-core',
      description: null,
      status: 'active',
      membershipId: 'm-1',
      membershipStatus: 'active',
      memberCount: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await useMobileWorkspaceStore.getState().setActiveWorkspace(ws);
    expect(useMobileWorkspaceStore.getState().activeWorkspaceId).toBe('ws-1');
    expect(useMobileWorkspaceStore.getState().activeWorkspace?.slug).toBe('ps-core');

    await useMobileWorkspaceStore.getState().clearWorkspaceContext();
    expect(useMobileWorkspaceStore.getState().activeWorkspaceId).toBeNull();
    expect(useMobileWorkspaceStore.getState().activeWorkspace).toBeNull();
  });

  it('partitions workspace-scoped query keys by workspaceId', () => {
    expect(mobileWorkspaceKeys.detail('ws-a')).toEqual(['mobile-workspace', 'ws-a', 'detail']);
    expect(mobileWorkspaceKeys.members('ws-b')).toEqual(['mobile-workspace', 'ws-b', 'members']);
  });
});
