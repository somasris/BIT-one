import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { LoadingState } from '../components/ui/FeedbackStates';
import { useAuthHydration } from '../features/auth/hooks';
import { AccountPage } from '../features/auth/pages/AccountPage';
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage';
import { HomePage } from '../features/auth/pages/HomePage';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { RegisterPage } from '../features/auth/pages/RegisterPage';
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage';
import { CreateGroupPage } from '../features/people-groups/pages/CreateGroupPage';
import { EditGroupPage } from '../features/people-groups/pages/EditGroupPage';
import { GroupDetailPage } from '../features/people-groups/pages/GroupDetailPage';
import { GroupsDirectoryPage } from '../features/people-groups/pages/GroupsDirectoryPage';
import { MemberProfilePage } from '../features/people-groups/pages/MemberProfilePage';
import { PeopleDirectoryPage } from '../features/people-groups/pages/PeopleDirectoryPage';
import { CreateResponsibilityPage } from '../features/responsibilities/pages/CreateResponsibilityPage';
import { EditResponsibilityPage } from '../features/responsibilities/pages/EditResponsibilityPage';
import { ResponsibilitiesDirectoryPage } from '../features/responsibilities/pages/ResponsibilitiesDirectoryPage';
import { ResponsibilityDetailPage } from '../features/responsibilities/pages/ResponsibilityDetailPage';
import { AssignmentsPage } from '../features/rbac/pages/AssignmentsPage';
import { PermissionsPage } from '../features/rbac/pages/PermissionsPage';
import { RoleDetailPage } from '../features/rbac/pages/RoleDetailPage';
import { RolesPage } from '../features/rbac/pages/RolesPage';
import { AcceptInvitationPage } from '../features/workspace/pages/AcceptInvitationPage';
import { CreateWorkspacePage } from '../features/workspace/pages/CreateWorkspacePage';
import { WorkspaceInvitationsPage } from '../features/workspace/pages/WorkspaceInvitationsPage';
import { WorkspaceMembersPage } from '../features/workspace/pages/WorkspaceMembersPage';
import { WorkspaceOverviewPage } from '../features/workspace/pages/WorkspaceOverviewPage';
import { WorkspaceSettingsPage } from '../features/workspace/pages/WorkspaceSettingsPage';
import { WorkspacesPage } from '../features/workspace/pages/WorkspacesPage';
import { useAuthStore } from '../stores/auth.store';

function ProtectedRoute({
  onNavigate,
  children,
}: {
  onNavigate: (path: string) => void;
  children: ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  useEffect(() => {
    if (isHydrated && !user) {
      onNavigate('/login');
    }
  }, [isHydrated, onNavigate, user]);

  if (!isHydrated || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Checking session..." />
      </main>
    );
  }

  return <>{children}</>;
}

function PublicOnlyRoute({
  onNavigate,
  children,
}: {
  onNavigate: (path: string) => void;
  children: ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  useEffect(() => {
    if (isHydrated && user) {
      onNavigate('/');
    }
  }, [isHydrated, onNavigate, user]);

  if (!isHydrated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Loading..." />
      </main>
    );
  }

  if (user) {
    return null;
  }

  return <>{children}</>;
}

function NotFoundView({ onNavigateHome }: { onNavigateHome: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-slate-900">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold">Page Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">The requested route does not exist.</p>
        <button
          type="button"
          onClick={onNavigateHome}
          className="mt-4 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
        >
          Return Home
        </button>
      </div>
    </main>
  );
}

export function AppRouter() {
  useAuthHydration();

  const [pathname, setPathname] = useState(() => window.location.pathname || '/');

  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((path: string) => {
    const targetPath = path || '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setPathname(targetPath.split('?')[0] || '/');
  }, []);

  if (pathname === '/login') {
    return (
      <PublicOnlyRoute onNavigate={navigate}>
        <LoginPage onNavigate={navigate} />
      </PublicOnlyRoute>
    );
  }

  if (pathname === '/register') {
    return (
      <PublicOnlyRoute onNavigate={navigate}>
        <RegisterPage onNavigate={navigate} />
      </PublicOnlyRoute>
    );
  }

  if (pathname === '/forgot-password') {
    return (
      <PublicOnlyRoute onNavigate={navigate}>
        <ForgotPasswordPage onNavigate={navigate} />
      </PublicOnlyRoute>
    );
  }

  if (pathname === '/reset-password') {
    return (
      <PublicOnlyRoute onNavigate={navigate}>
        <ResetPasswordPage onNavigate={navigate} />
      </PublicOnlyRoute>
    );
  }

  if (pathname === '/' || pathname === '') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <HomePage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname === '/account') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <AccountPage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname === '/roles') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <RolesPage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname === '/permissions') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <PermissionsPage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname.startsWith('/roles/')) {
    const roleId = pathname.slice('/roles/'.length).trim();
    if (roleId) {
      return (
        <ProtectedRoute onNavigate={navigate}>
          <RoleDetailPage roleId={roleId} onNavigate={navigate} />
        </ProtectedRoute>
      );
    }
  }

  if (pathname === '/access/assignments') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <AssignmentsPage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname === '/workspaces') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <WorkspacesPage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname === '/workspaces/new') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <CreateWorkspacePage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname === '/invitations/accept') {
    return (
      <ProtectedRoute onNavigate={navigate}>
        <AcceptInvitationPage onNavigate={navigate} />
      </ProtectedRoute>
    );
  }

  if (pathname.startsWith('/workspaces/')) {
    const rest = pathname.slice('/workspaces/'.length);
    const parts = rest.split('/').filter(Boolean);
    const workspaceId = parts[0];
    const subRoute = parts[1];

    if (workspaceId && !subRoute) {
      return (
        <ProtectedRoute onNavigate={navigate}>
          <WorkspaceOverviewPage workspaceId={workspaceId} onNavigate={navigate} />
        </ProtectedRoute>
      );
    }

    if (workspaceId && subRoute === 'settings') {
      return (
        <ProtectedRoute onNavigate={navigate}>
          <WorkspaceSettingsPage workspaceId={workspaceId} onNavigate={navigate} />
        </ProtectedRoute>
      );
    }

    if (workspaceId && subRoute === 'members') {
      return (
        <ProtectedRoute onNavigate={navigate}>
          <WorkspaceMembersPage workspaceId={workspaceId} onNavigate={navigate} />
        </ProtectedRoute>
      );
    }

    if (workspaceId && subRoute === 'invitations') {
      return (
        <ProtectedRoute onNavigate={navigate}>
          <WorkspaceInvitationsPage workspaceId={workspaceId} onNavigate={navigate} />
        </ProtectedRoute>
      );
    }

    if (workspaceId && subRoute === 'people') {
      const membershipId = parts[2];
      if (membershipId) {
        return (
          <ProtectedRoute onNavigate={navigate}>
            <MemberProfilePage
              workspaceId={workspaceId}
              membershipId={membershipId}
              onNavigate={navigate}
            />
          </ProtectedRoute>
        );
      }
      return (
        <ProtectedRoute onNavigate={navigate}>
          <PeopleDirectoryPage workspaceId={workspaceId} onNavigate={navigate} />
        </ProtectedRoute>
      );
    }

    if (workspaceId && subRoute === 'groups') {
      const groupId = parts[2];
      const action = parts[3];
      if (groupId === 'new') {
        return (
          <ProtectedRoute onNavigate={navigate}>
            <CreateGroupPage workspaceId={workspaceId} onNavigate={navigate} />
          </ProtectedRoute>
        );
      }
      if (groupId && action === 'edit') {
        return (
          <ProtectedRoute onNavigate={navigate}>
            <EditGroupPage workspaceId={workspaceId} groupId={groupId} onNavigate={navigate} />
          </ProtectedRoute>
        );
      }
      if (groupId) {
        return (
          <ProtectedRoute onNavigate={navigate}>
            <GroupDetailPage workspaceId={workspaceId} groupId={groupId} onNavigate={navigate} />
          </ProtectedRoute>
        );
      }
      return (
        <ProtectedRoute onNavigate={navigate}>
          <GroupsDirectoryPage workspaceId={workspaceId} onNavigate={navigate} />
        </ProtectedRoute>
      );
    }

    if (workspaceId && subRoute === 'responsibilities') {
      const responsibilityId = parts[2];
      const action = parts[3];
      if (responsibilityId === 'new') {
        return (
          <ProtectedRoute onNavigate={navigate}>
            <CreateResponsibilityPage workspaceId={workspaceId} onNavigate={navigate} />
          </ProtectedRoute>
        );
      }
      if (responsibilityId && action === 'edit') {
        return (
          <ProtectedRoute onNavigate={navigate}>
            <EditResponsibilityPage
              workspaceId={workspaceId}
              responsibilityId={responsibilityId}
              onNavigate={navigate}
            />
          </ProtectedRoute>
        );
      }
      if (responsibilityId) {
        return (
          <ProtectedRoute onNavigate={navigate}>
            <ResponsibilityDetailPage
              workspaceId={workspaceId}
              responsibilityId={responsibilityId}
              onNavigate={navigate}
            />
          </ProtectedRoute>
        );
      }
      return (
        <ProtectedRoute onNavigate={navigate}>
          <ResponsibilitiesDirectoryPage workspaceId={workspaceId} onNavigate={navigate} />
        </ProtectedRoute>
      );
    }
  }

  return <NotFoundView onNavigateHome={() => navigate('/')} />;
}
