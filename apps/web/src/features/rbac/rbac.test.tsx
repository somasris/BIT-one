import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../../lib/query-client';
import { useAuthStore } from '../../stores/auth.store';
import { HomePage } from '../auth/pages/HomePage';
import { rbacApi } from './api';
import { RolesPage } from './pages/RolesPage';

function renderWithQuery(ui: React.ReactElement) {
  const client = createQueryClient();
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function setAuthenticatedUser() {
  useAuthStore.getState().setSession(
    {
      id: 'user-1',
      email: 'user@bitone.dev',
      displayName: 'Test User',
      isActive: true,
      emailVerifiedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    'token-123',
  );
}

describe('@bitone/web RBAC permission-aware UI', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
  });

  it('hides RBAC navigation buttons on HomePage when user has no permissions', async () => {
    setAuthenticatedUser();
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'user-1',
      scopeType: 'platform',
      scopeId: null,
      permissions: [],
      deniedPermissions: [],
      assignments: [],
    });

    renderWithQuery(<HomePage onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Active platform permissions:/i)).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Roles & Permissions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Role Assignments' })).not.toBeInTheDocument();
  });

  it('shows RBAC navigation buttons on HomePage when user has role:read and role:assign', async () => {
    setAuthenticatedUser();
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'user-1',
      scopeType: 'platform',
      scopeId: null,
      permissions: ['role:read', 'role:assign'],
      deniedPermissions: [],
      assignments: [],
    });

    renderWithQuery(<HomePage onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Roles & Permissions' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Role Assignments' })).toBeInTheDocument();
    });
  });

  it('renders 403 Forbidden state on RolesPage when user lacks role:read', async () => {
    setAuthenticatedUser();
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'user-1',
      scopeType: 'platform',
      scopeId: null,
      permissions: [],
      deniedPermissions: [],
      assignments: [],
    });

    renderWithQuery(<RolesPage onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('403 Forbidden')).toBeInTheDocument();
      expect(screen.getByText('Roles Access Restricted')).toBeInTheDocument();
    });
  });

  it('renders roles list and hides Create Custom Role button if user lacks role:create', async () => {
    setAuthenticatedUser();
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'user-1',
      scopeType: 'platform',
      scopeId: null,
      permissions: ['role:read'],
      deniedPermissions: [],
      assignments: [],
    });
    vi.spyOn(rbacApi, 'listRoles').mockResolvedValue([
      {
        id: 'role-1',
        key: 'platform_admin',
        name: 'Platform Admin',
        description: 'Full admin',
        scopeType: 'platform',
        scopeId: null,
        isSystem: true,
        isActive: true,
        permissionCount: 36,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);

    renderWithQuery(<RolesPage onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Platform Admin')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Create Custom Role' })).not.toBeInTheDocument();
  });
});
