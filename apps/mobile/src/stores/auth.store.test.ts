import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMobileAccessToken } from '../lib/api-client';

const secureStoreMocks = vi.hoisted(() => ({
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
  deleteItemAsync: vi.fn(),
}));

vi.mock('expo-secure-store', () => secureStoreMocks);

import { useMobileAuthStore } from './auth.store';

describe('@bitone/mobile auth store and SecureStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('persists refresh token in SecureStore and clears both memory and SecureStore on logout', async () => {
    const user = {
      id: 'u-mobile-1',
      email: 'mobile@bitone.dev',
      displayName: 'Mobile User',
      isActive: true,
      emailVerifiedAt: null,
      createdAt: '2026-12-03T00:00:00.000Z',
      updatedAt: '2026-12-03T00:00:00.000Z',
    };

    await useMobileAuthStore.getState().setSession(user, 'access-123', 'refresh-456');

    expect(secureStoreMocks.setItemAsync).toHaveBeenCalledWith(
      'bitone.auth.refresh_token',
      'refresh-456',
    );
    expect(getMobileAccessToken()).toBe('access-123');
    expect(useMobileAuthStore.getState().user?.email).toBe('mobile@bitone.dev');

    await useMobileAuthStore.getState().clearSession();

    expect(secureStoreMocks.deleteItemAsync).toHaveBeenCalledWith('bitone.auth.refresh_token');
    expect(getMobileAccessToken()).toBeNull();
    expect(useMobileAuthStore.getState().user).toBeNull();
  });
});
