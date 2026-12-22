import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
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
import { CreateProjectPage } from '../features/projects/pages/CreateProjectPage';
import { EditProjectPage } from '../features/projects/pages/EditProjectPage';
import { ProjectMembersPage } from '../features/projects/pages/ProjectMembersPage';
import { ProjectOverviewPage } from '../features/projects/pages/ProjectOverviewPage';
import { ProjectResponsibilitiesPage } from '../features/projects/pages/ProjectResponsibilitiesPage';
import { ProjectsDirectoryPage } from '../features/projects/pages/ProjectsDirectoryPage';
import { AssignmentsPage } from '../features/rbac/pages/AssignmentsPage';
import { PermissionsPage } from '../features/rbac/pages/PermissionsPage';
import { RoleDetailPage } from '../features/rbac/pages/RoleDetailPage';
import { RolesPage } from '../features/rbac/pages/RolesPage';
import { CreateResponsibilityPage } from '../features/responsibilities/pages/CreateResponsibilityPage';
import { EditResponsibilityPage } from '../features/responsibilities/pages/EditResponsibilityPage';
import { ResponsibilitiesDirectoryPage } from '../features/responsibilities/pages/ResponsibilitiesDirectoryPage';
import { ResponsibilityDetailPage } from '../features/responsibilities/pages/ResponsibilityDetailPage';
import { CreateTaskPage } from '../features/tasks/pages/CreateTaskPage';
import { EditTaskPage } from '../features/tasks/pages/EditTaskPage';
import { MyTasksPage } from '../features/tasks/pages/MyTasksPage';
import { ProjectTasksPage } from '../features/tasks/pages/ProjectTasksPage';
import { TaskDetailsPage } from '../features/tasks/pages/TaskDetailsPage';
import { CalendarEventDetailPage } from '../features/milestones-calendar/pages/CalendarEventDetailPage';
import { CalendarPage } from '../features/milestones-calendar/pages/CalendarPage';
import { CreateMilestonePage } from '../features/milestones-calendar/pages/CreateMilestonePage';
import { EditMilestonePage } from '../features/milestones-calendar/pages/EditMilestonePage';
import { MilestoneDetailPage } from '../features/milestones-calendar/pages/MilestoneDetailPage';
import { MilestonesDirectoryPage } from '../features/milestones-calendar/pages/MilestonesDirectoryPage';
import { ProjectTimelinePage } from '../features/milestones-calendar/pages/ProjectTimelinePage';
import { AvailabilityCalendarPage } from '../features/availability/pages/AvailabilityCalendarPage';
import { MemberAvailabilityPage } from '../features/availability/pages/MemberAvailabilityPage';
import { MyAvailabilityPage } from '../features/availability/pages/MyAvailabilityPage';
import { CommunicationPage } from '../features/communication/pages/CommunicationPage';
import { AcceptInvitationPage } from '../features/workspace/pages/AcceptInvitationPage';
import { CreateWorkspacePage } from '../features/workspace/pages/CreateWorkspacePage';
import { WorkspaceInvitationsPage } from '../features/workspace/pages/WorkspaceInvitationsPage';
import { WorkspaceMembersPage } from '../features/workspace/pages/WorkspaceMembersPage';
import { WorkspaceOverviewPage } from '../features/workspace/pages/WorkspaceOverviewPage';
import { WorkspaceSettingsPage } from '../features/workspace/pages/WorkspaceSettingsPage';
import { WorkspacesPage } from '../features/workspace/pages/WorkspacesPage';
import { useAuthStore } from '../stores/auth.store';
import { useWorkspaceStore } from '../stores/workspace.store';

function ProtectedRoute({
  currentPath,
  workspaceId,
  onNavigate,
  children,
}: {
  currentPath: string;
  workspaceId: string | null;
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
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-app)] p-6">
        <LoadingState label="Checking session..." />
      </main>
    );
  }

  return (
    <AppShell currentPath={currentPath} workspaceId={workspaceId} onNavigate={onNavigate}>
      {children}
    </AppShell>
  );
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
      <main className="flex min-h-screen items-center justify-center bg-[var(--bg-app)] p-6">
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
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-app)] p-6 text-[var(--text-primary)]">
      <div className="w-full max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          404
        </p>
        <h1 className="mt-1 text-xl font-semibold">Page Not Found</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          The requested route does not exist.
        </p>
        <Button size="sm" onClick={onNavigateHome} className="mt-5">
          Return Home
        </Button>
      </div>
    </main>
  );
}

export function AppRouter() {
  useAuthHydration();

  const [pathname, setPathname] = useState(() => window.location.pathname || '/');
  const storedWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);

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

  const routeWorkspaceMatch = pathname.startsWith('/workspaces/')
    ? pathname.slice('/workspaces/'.length).split('/').filter(Boolean)[0]
    : null;
  const shellWorkspaceId =
    routeWorkspaceMatch && routeWorkspaceMatch !== 'new' ? routeWorkspaceMatch : storedWorkspaceId;

  const wrapProtected = (node: ReactNode) => (
    <ProtectedRoute currentPath={pathname} workspaceId={shellWorkspaceId} onNavigate={navigate}>
      {node}
    </ProtectedRoute>
  );

  if (pathname === '/' || pathname === '') {
    return wrapProtected(<HomePage onNavigate={navigate} />);
  }

  if (pathname === '/account') {
    return wrapProtected(<AccountPage onNavigate={navigate} />);
  }

  if (pathname === '/roles') {
    return wrapProtected(<RolesPage onNavigate={navigate} />);
  }

  if (pathname === '/permissions') {
    return wrapProtected(<PermissionsPage onNavigate={navigate} />);
  }

  if (pathname.startsWith('/roles/')) {
    const roleId = pathname.slice('/roles/'.length).trim();
    if (roleId) {
      return wrapProtected(<RoleDetailPage roleId={roleId} onNavigate={navigate} />);
    }
  }

  if (pathname === '/access/assignments') {
    return wrapProtected(<AssignmentsPage onNavigate={navigate} />);
  }

  if (pathname === '/workspaces') {
    return wrapProtected(<WorkspacesPage onNavigate={navigate} />);
  }

  if (pathname === '/workspaces/new') {
    return wrapProtected(<CreateWorkspacePage onNavigate={navigate} />);
  }

  if (pathname === '/invitations/accept') {
    return wrapProtected(<AcceptInvitationPage onNavigate={navigate} />);
  }

  if (pathname.startsWith('/workspaces/')) {
    const rest = pathname.slice('/workspaces/'.length);
    const parts = rest.split('/').filter(Boolean);
    const workspaceId = parts[0];
    const subRoute = parts[1];

    if (workspaceId && !subRoute) {
      return wrapProtected(
        <WorkspaceOverviewPage workspaceId={workspaceId} onNavigate={navigate} />,
      );
    }

    if (workspaceId && subRoute === 'settings') {
      return wrapProtected(
        <WorkspaceSettingsPage workspaceId={workspaceId} onNavigate={navigate} />,
      );
    }

    if (workspaceId && subRoute === 'members') {
      return wrapProtected(
        <WorkspaceMembersPage workspaceId={workspaceId} onNavigate={navigate} />,
      );
    }

    if (workspaceId && subRoute === 'invitations') {
      return wrapProtected(
        <WorkspaceInvitationsPage workspaceId={workspaceId} onNavigate={navigate} />,
      );
    }

    if (workspaceId && subRoute === 'people') {
      const membershipId = parts[2];
      if (membershipId && parts[3] === 'availability') {
        return wrapProtected(
          <MemberAvailabilityPage
            workspaceId={workspaceId}
            membershipId={membershipId}
            onNavigate={navigate}
          />,
        );
      }
      if (membershipId) {
        return wrapProtected(
          <MemberProfilePage
            workspaceId={workspaceId}
            membershipId={membershipId}
            onNavigate={navigate}
          />,
        );
      }
      return wrapProtected(<PeopleDirectoryPage workspaceId={workspaceId} onNavigate={navigate} />);
    }

    if (workspaceId && subRoute === 'groups') {
      const groupId = parts[2];
      const action = parts[3];
      if (groupId === 'new') {
        return wrapProtected(<CreateGroupPage workspaceId={workspaceId} onNavigate={navigate} />);
      }
      if (groupId && action === 'edit') {
        return wrapProtected(
          <EditGroupPage workspaceId={workspaceId} groupId={groupId} onNavigate={navigate} />,
        );
      }
      if (groupId) {
        return wrapProtected(
          <GroupDetailPage workspaceId={workspaceId} groupId={groupId} onNavigate={navigate} />,
        );
      }
      return wrapProtected(<GroupsDirectoryPage workspaceId={workspaceId} onNavigate={navigate} />);
    }

    if (workspaceId && subRoute === 'projects') {
      const projectId = parts[2];
      const action = parts[3];
      if (projectId === 'new') {
        return wrapProtected(<CreateProjectPage workspaceId={workspaceId} onNavigate={navigate} />);
      }
      if (projectId && action === 'edit') {
        return wrapProtected(
          <EditProjectPage workspaceId={workspaceId} projectId={projectId} onNavigate={navigate} />,
        );
      }
      if (projectId && action === 'members') {
        return wrapProtected(
          <ProjectMembersPage
            workspaceId={workspaceId}
            projectId={projectId}
            onNavigate={navigate}
          />,
        );
      }
      if (projectId && action === 'responsibilities') {
        return wrapProtected(
          <ProjectResponsibilitiesPage
            workspaceId={workspaceId}
            projectId={projectId}
            onNavigate={navigate}
          />,
        );
      }
      if (projectId && action === 'timeline') {
        return wrapProtected(
          <ProjectTimelinePage
            workspaceId={workspaceId}
            projectId={projectId}
            onNavigate={navigate}
          />,
        );
      }
      if (projectId && action === 'milestones' && parts[4] === 'new') {
        return wrapProtected(
          <CreateMilestonePage
            workspaceId={workspaceId}
            projectId={projectId}
            onNavigate={navigate}
          />,
        );
      }
      if (projectId && action === 'tasks') {
        const subAction = parts[4];
        if (subAction === 'new') {
          const parentTaskId = new URLSearchParams(window.location.search).get('parentTaskId');
          return wrapProtected(
            <CreateTaskPage
              workspaceId={workspaceId}
              projectId={projectId}
              parentTaskId={parentTaskId}
              onNavigate={navigate}
            />,
          );
        }
        return wrapProtected(
          <ProjectTasksPage
            workspaceId={workspaceId}
            projectId={projectId}
            onNavigate={navigate}
          />,
        );
      }
      if (projectId) {
        return wrapProtected(
          <ProjectOverviewPage
            workspaceId={workspaceId}
            projectId={projectId}
            onNavigate={navigate}
          />,
        );
      }
      return wrapProtected(
        <ProjectsDirectoryPage workspaceId={workspaceId} onNavigate={navigate} />,
      );
    }

    if (workspaceId && subRoute === 'responsibilities') {
      const responsibilityId = parts[2];
      const action = parts[3];
      if (responsibilityId === 'new') {
        return wrapProtected(
          <CreateResponsibilityPage workspaceId={workspaceId} onNavigate={navigate} />,
        );
      }
      if (responsibilityId && action === 'edit') {
        return wrapProtected(
          <EditResponsibilityPage
            workspaceId={workspaceId}
            responsibilityId={responsibilityId}
            onNavigate={navigate}
          />,
        );
      }
      if (responsibilityId) {
        return wrapProtected(
          <ResponsibilityDetailPage
            workspaceId={workspaceId}
            responsibilityId={responsibilityId}
            onNavigate={navigate}
          />,
        );
      }
      return wrapProtected(
        <ResponsibilitiesDirectoryPage workspaceId={workspaceId} onNavigate={navigate} />,
      );
    }

    if (workspaceId && subRoute === 'tasks') {
      const taskId = parts[2];
      const action = parts[3];
      if (taskId && action === 'edit') {
        return wrapProtected(
          <EditTaskPage workspaceId={workspaceId} taskId={taskId} onNavigate={navigate} />,
        );
      }
      if (taskId) {
        return wrapProtected(
          <TaskDetailsPage workspaceId={workspaceId} taskId={taskId} onNavigate={navigate} />,
        );
      }
      return wrapProtected(<MyTasksPage workspaceId={workspaceId} onNavigate={navigate} />);
    }

    if (workspaceId && subRoute === 'milestones') {
      const milestoneId = parts[2];
      const action = parts[3];
      if (milestoneId && action === 'edit') {
        return wrapProtected(
          <EditMilestonePage
            workspaceId={workspaceId}
            milestoneId={milestoneId}
            onNavigate={navigate}
          />,
        );
      }
      if (milestoneId) {
        return wrapProtected(
          <MilestoneDetailPage
            workspaceId={workspaceId}
            milestoneId={milestoneId}
            onNavigate={navigate}
          />,
        );
      }
      return wrapProtected(
        <MilestonesDirectoryPage workspaceId={workspaceId} onNavigate={navigate} />,
      );
    }

    if (workspaceId && subRoute === 'calendar') {
      if (parts[2] === 'events' && parts[3]) {
        return wrapProtected(
          <CalendarEventDetailPage
            workspaceId={workspaceId}
            eventId={parts[3]}
            onNavigate={navigate}
          />,
        );
      }
      return wrapProtected(<CalendarPage workspaceId={workspaceId} onNavigate={navigate} />);
    }

    if (workspaceId && subRoute === 'availability') {
      if (parts[2] === 'calendar') {
        return wrapProtected(
          <AvailabilityCalendarPage workspaceId={workspaceId} onNavigate={navigate} />,
        );
      }
      return wrapProtected(<MyAvailabilityPage workspaceId={workspaceId} onNavigate={navigate} />);
    }

    if (workspaceId && subRoute === 'communication') {
      return wrapProtected(
        <CommunicationPage
          workspaceId={workspaceId}
          initialChannelId={parts[2]}
          onNavigate={navigate}
        />,
      );
    }
  }

  return <NotFoundView onNavigateHome={() => navigate('/')} />;
}
