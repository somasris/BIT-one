import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../../lib/query-client';
import { useAuthStore } from '../../stores/auth.store';
import { HomePage } from '../auth/pages/HomePage';
import { rbacApi } from './api';
import { PermissionsPage } from './pages/PermissionsPage';
import { RoleDetailPage } from './pages/RoleDetailPage';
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

  it('shows Permission Registry button on HomePage when permission:read is held', async () => {
    setAuthenticatedUser();
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'user-1',
      scopeType: 'platform',
      scopeId: null,
      permissions: ['permission:read'],
      deniedPermissions: [],
      assignments: [],
    });

    renderWithQuery(<HomePage onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Permission Registry' })).toBeInTheDocument();
    });
  });

  it('filters permissions by search and category on PermissionsPage', async () => {
    setAuthenticatedUser();
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'user-1',
      scopeType: 'platform',
      scopeId: null,
      permissions: ['permission:read'],
      deniedPermissions: [],
      assignments: [],
    });
    vi.spyOn(rbacApi, 'listPermissions').mockResolvedValue([
      {
        id: 'p1',
        key: 'role:read',
        resource: 'role',
        action: 'read',
        description: 'View roles',
        scopeTypes: ['platform'],
        isSystem: true,
      },
      {
        id: 'p2',
        key: 'task:create',
        resource: 'task',
        action: 'create',
        description: 'Create tasks',
        scopeTypes: ['workspace'],
        isSystem: true,
      },
    ]);

    renderWithQuery(<PermissionsPage onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('role:read')).toBeInTheDocument();
      expect(screen.getByText('task:create')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Filter by category'), { target: { value: 'task' } });
    expect(screen.queryByText('role:read')).not.toBeInTheDocument();
    expect(screen.getByText('task:create')).toBeInTheDocument();
  });

  it('groups permissions by category and allows editing custom role on RoleDetailPage', async () => {
    setAuthenticatedUser();
    vi.spyOn(rbacApi, 'getMyEffectivePermissions').mockResolvedValue({
      userId: 'user-1',
      scopeType: 'platform',
      scopeId: null,
      permissions: ['role:read', 'role:update', 'permission:read', 'permission:assign'],
      deniedPermissions: [],
      assignments: [],
    });
    vi.spyOn(rbacApi, 'getRoleById').mockResolvedValue({
      id: 'role-custom',
      key: 'auditor',
      name: 'Auditor',
      description: 'Audit role',
      scopeType: 'platform',
      scopeId: null,
      isSystem: false,
      isActive: true,
      permissions: [
        {
          id: 'p1',
          key: 'role:read',
          resource: 'role',
          action: 'read',
          description: 'View roles',
          effect: 'allow',
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    vi.spyOn(rbacApi, 'listPermissions').mockResolvedValue([
      {
        id: 'p1',
        key: 'role:read',
        resource: 'role',
        action: 'read',
        description: 'View roles',
        scopeTypes: ['platform'],
        isSystem: true,
      },
    ]);

    renderWithQuery(<RoleDetailPage roleId="role-custom" onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Auditor')).toBeInTheDocument();
      expect(screen.getByText(/role \(1\)/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Edit Role' })).toBeInTheDocument();
    });
  });
});
