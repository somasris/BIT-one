import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { LoadingState } from '../components/FeedbackStates';
import { useMobileAuthHydration } from '../features/auth/hooks';
import { AccountScreen } from '../features/auth/screens/AccountScreen';
import { ForgotPasswordScreen } from '../features/auth/screens/ForgotPasswordScreen';
import { HomeScreen, type AuthRoute } from '../features/auth/screens/HomeScreen';
import { LoginScreen, type UnauthRoute } from '../features/auth/screens/LoginScreen';
import { RegisterScreen } from '../features/auth/screens/RegisterScreen';
import { ResetPasswordScreen } from '../features/auth/screens/ResetPasswordScreen';
import { AssignmentsScreen } from '../features/rbac/screens/AssignmentsScreen';
import { PermissionsScreen } from '../features/rbac/screens/PermissionsScreen';
import { RoleDetailScreen } from '../features/rbac/screens/RoleDetailScreen';
import { RolesScreen } from '../features/rbac/screens/RolesScreen';
import { AcceptInvitationScreen } from '../features/workspace/screens/AcceptInvitationScreen';
import { CreateWorkspaceScreen } from '../features/workspace/screens/CreateWorkspaceScreen';
import { WorkspaceInvitationsScreen } from '../features/workspace/screens/WorkspaceInvitationsScreen';
import { WorkspaceMembersScreen } from '../features/workspace/screens/WorkspaceMembersScreen';
import { WorkspaceOverviewScreen } from '../features/workspace/screens/WorkspaceOverviewScreen';
import { WorkspaceSettingsScreen } from '../features/workspace/screens/WorkspaceSettingsScreen';
import { WorkspacesScreen } from '../features/workspace/screens/WorkspacesScreen';
import { useMobileAuthStore } from '../stores/auth.store';
import { useMobileWorkspaceStore } from '../stores/workspace.store';

export function AppNavigator() {
  useMobileAuthHydration();

  const user = useMobileAuthStore((s) => s.user);
  const isHydrated = useMobileAuthStore((s) => s.isHydrated);
  const activeWorkspaceId = useMobileWorkspaceStore((s) => s.activeWorkspaceId);
  const hydrateWorkspaceId = useMobileWorkspaceStore((s) => s.hydrateWorkspaceId);
  const [unauthRoute, setUnauthRoute] = useState<UnauthRoute>('login');
  const [authRoute, setAuthRoute] = useState<AuthRoute>('home');
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');

  useEffect(() => {
    void hydrateWorkspaceId();
  }, [hydrateWorkspaceId]);

  const currentWorkspaceId = selectedWorkspaceId || activeWorkspaceId || '';

  if (!isHydrated) {
    return (
      <>
        <LoadingState label="Checking session..." />
        <StatusBar style="auto" />
      </>
    );
  }

  if (!user) {
    return (
      <>
        {unauthRoute === 'login' && <LoginScreen onNavigate={setUnauthRoute} />}
        {unauthRoute === 'register' && <RegisterScreen onNavigate={setUnauthRoute} />}
        {unauthRoute === 'forgot-password' && <ForgotPasswordScreen onNavigate={setUnauthRoute} />}
        {unauthRoute === 'reset-password' && <ResetPasswordScreen onNavigate={setUnauthRoute} />}
        <StatusBar style="auto" />
      </>
    );
  }

  return (
    <>
      {authRoute === 'home' && <HomeScreen onNavigate={setAuthRoute} />}
      {authRoute === 'account' && <AccountScreen onNavigate={setAuthRoute} />}
      {authRoute === 'roles' && (
        <RolesScreen
          onBack={() => setAuthRoute('home')}
          onSelectRole={(roleId) => {
            setSelectedRoleId(roleId);
            setAuthRoute('role-detail');
          }}
        />
      )}
      {authRoute === 'role-detail' && (
        <RoleDetailScreen roleId={selectedRoleId} onBack={() => setAuthRoute('roles')} />
      )}
      {authRoute === 'permissions' && <PermissionsScreen onBack={() => setAuthRoute('home')} />}
      {authRoute === 'assignments' && <AssignmentsScreen onBack={() => setAuthRoute('home')} />}
      {authRoute === 'workspaces' && (
        <WorkspacesScreen
          onBack={() => setAuthRoute('home')}
          onCreate={() => setAuthRoute('workspace-create')}
          onAcceptInvitation={() => setAuthRoute('invitation-accept')}
          onSelectWorkspace={(wsId) => {
            setSelectedWorkspaceId(wsId);
            setAuthRoute('workspace-overview');
          }}
        />
      )}
      {authRoute === 'workspace-create' && (
        <CreateWorkspaceScreen
          onBack={() => setAuthRoute('workspaces')}
          onCreated={(wsId) => {
            setSelectedWorkspaceId(wsId);
            setAuthRoute('workspace-overview');
          }}
        />
      )}
      {authRoute === 'workspace-overview' && (
        <WorkspaceOverviewScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspaces')}
          onMembers={() => setAuthRoute('workspace-members')}
          onInvitations={() => setAuthRoute('workspace-invitations')}
          onSettings={() => setAuthRoute('workspace-settings')}
        />
      )}
      {authRoute === 'workspace-settings' && (
        <WorkspaceSettingsScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
        />
      )}
      {authRoute === 'workspace-members' && (
        <WorkspaceMembersScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
          onLeftWorkspace={() => {
            setSelectedWorkspaceId('');
            setAuthRoute('workspaces');
          }}
        />
      )}
      {authRoute === 'workspace-invitations' && (
        <WorkspaceInvitationsScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
        />
      )}
      {authRoute === 'invitation-accept' && (
        <AcceptInvitationScreen
          onBack={() => setAuthRoute('workspaces')}
          onAccepted={(wsId) => {
            setSelectedWorkspaceId(wsId);
            setAuthRoute('workspace-overview');
          }}
        />
      )}
      <StatusBar style="auto" />
    </>
  );
}
