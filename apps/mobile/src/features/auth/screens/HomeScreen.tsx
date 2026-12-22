import { Pressable, StyleSheet, Text, View } from 'react-native';
import { APP_NAME, INITIAL_WORKSPACE_NAME } from '@bitone/types';
import { useMobileAuthStore } from '../../../stores/auth.store';
import { useMobileWorkspaceStore } from '../../../stores/workspace.store';
import { MobileCan } from '../../rbac/components/Can';
import { useMobileEffectivePermissionsQuery } from '../../rbac/hooks';
import { authStyles } from '../components/AuthScreenShell';
import { useMobileLogoutMutation } from '../hooks';

export type AuthRoute =
  | 'home'
  | 'account'
  | 'roles'
  | 'role-detail'
  | 'permissions'
  | 'assignments'
  | 'workspaces'
  | 'workspace-create'
  | 'workspace-overview'
  | 'workspace-settings'
  | 'workspace-members'
  | 'workspace-invitations'
  | 'invitation-accept'
  | 'people-directory'
  | 'member-profile'
  | 'groups-directory'
  | 'group-create'
  | 'group-detail'
  | 'group-members'
  | 'group-edit'
  | 'projects-directory'
  | 'project-create'
  | 'project-overview'
  | 'project-edit'
  | 'project-members'
  | 'project-responsibilities'
  | 'my-tasks'
  | 'project-tasks'
  | 'task-create'
  | 'task-details'
  | 'task-edit'
  | 'task-assignments'
  | 'calendar'
  | 'calendar-event-detail'
  | 'milestones-directory'
  | 'project-timeline'
  | 'milestone-detail'
  | 'milestone-create'
  | 'my-availability'
  | 'availability-calendar'
  | 'member-availability'
  | 'communication'
  | 'responsibilities-directory'
  | 'responsibility-create'
  | 'responsibility-detail'
  | 'responsibility-edit';

export interface HomeScreenProps {
  onNavigate: (route: AuthRoute) => void;
}

export function HomeScreen({ onNavigate }: HomeScreenProps) {
  const user = useMobileAuthStore((s) => s.user);
  const activeWorkspace = useMobileWorkspaceStore((s) => s.activeWorkspace);
  const clearWorkspaceContext = useMobileWorkspaceStore((s) => s.clearWorkspaceContext);
  const logoutMutation = useMobileLogoutMutation();
  const effectiveQuery = useMobileEffectivePermissionsQuery();
  const permissionCount = effectiveQuery.data?.permissions.length ?? 0;

  const handleLogout = async () => {
    await clearWorkspaceContext();
    logoutMutation.mutate();
  };

  return (
    <View style={styles.container}>
      <View style={authStyles.card}>
        <Text style={authStyles.workspace}>{INITIAL_WORKSPACE_NAME}</Text>
        <Text style={authStyles.appTitle}>{APP_NAME}</Text>
        <Text style={styles.welcome}>
          Signed in as {user?.displayName} ({user?.email}).
        </Text>
        <Text style={styles.note}>
          Active platform permissions: {permissionCount}.
          {activeWorkspace
            ? ` Active workspace: ${activeWorkspace.name}.`
            : ' No active workspace selected.'}
        </Text>

        <View style={styles.actions}>
          <Pressable style={authStyles.primaryButton} onPress={() => onNavigate('workspaces')}>
            <Text style={authStyles.primaryButtonText}>Workspaces</Text>
          </Pressable>

          <Pressable style={authStyles.secondaryButton} onPress={() => onNavigate('account')}>
            <Text style={authStyles.secondaryButtonText}>Account &amp; Sessions</Text>
          </Pressable>

          <MobileCan anyOf={['role:read', 'permission:read']}>
            <Pressable style={authStyles.secondaryButton} onPress={() => onNavigate('roles')}>
              <Text style={authStyles.secondaryButtonText}>Roles &amp; Permissions</Text>
            </Pressable>
          </MobileCan>

          <MobileCan permission="permission:read">
            <Pressable style={authStyles.secondaryButton} onPress={() => onNavigate('permissions')}>
              <Text style={authStyles.secondaryButtonText}>Permission Registry</Text>
            </Pressable>
          </MobileCan>

          <MobileCan permission="role:assign">
            <Pressable style={authStyles.secondaryButton} onPress={() => onNavigate('assignments')}>
              <Text style={authStyles.secondaryButtonText}>Role Assignments</Text>
            </Pressable>
          </MobileCan>

          <Pressable
            style={authStyles.secondaryButton}
            disabled={logoutMutation.isPending}
            onPress={() => void handleLogout()}
          >
            <Text style={authStyles.secondaryButtonText}>
              {logoutMutation.isPending ? 'Signing out...' : 'Sign out'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    padding: 20,
  },
  welcome: {
    marginTop: 14,
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '500',
  },
  note: {
    marginTop: 6,
    fontSize: 12,
    color: '#64748b',
  },
  actions: {
    marginTop: 20,
    gap: 10,
  },
});
