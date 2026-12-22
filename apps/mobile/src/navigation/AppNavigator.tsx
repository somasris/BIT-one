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
import { CreateGroupScreen } from '../features/people-groups/screens/CreateGroupScreen';
import { EditGroupScreen } from '../features/people-groups/screens/EditGroupScreen';
import { GroupDetailScreen } from '../features/people-groups/screens/GroupDetailScreen';
import { GroupMembersScreen } from '../features/people-groups/screens/GroupMembersScreen';
import { GroupsDirectoryScreen } from '../features/people-groups/screens/GroupsDirectoryScreen';
import { MemberProfileScreen } from '../features/people-groups/screens/MemberProfileScreen';
import { PeopleDirectoryScreen } from '../features/people-groups/screens/PeopleDirectoryScreen';
import { CreateProjectScreen } from '../features/projects/screens/CreateProjectScreen';
import { EditProjectScreen } from '../features/projects/screens/EditProjectScreen';
import { ProjectMembersScreen } from '../features/projects/screens/ProjectMembersScreen';
import { ProjectOverviewScreen } from '../features/projects/screens/ProjectOverviewScreen';
import { ProjectResponsibilitiesScreen } from '../features/projects/screens/ProjectResponsibilitiesScreen';
import { ProjectsDirectoryScreen } from '../features/projects/screens/ProjectsDirectoryScreen';
import { CreateResponsibilityScreen } from '../features/responsibilities/screens/CreateResponsibilityScreen';
import { EditResponsibilityScreen } from '../features/responsibilities/screens/EditResponsibilityScreen';
import { ResponsibilitiesDirectoryScreen } from '../features/responsibilities/screens/ResponsibilitiesDirectoryScreen';
import { ResponsibilityDetailScreen } from '../features/responsibilities/screens/ResponsibilityDetailScreen';
import { CreateTaskScreen } from '../features/tasks/screens/CreateTaskScreen';
import { EditTaskScreen } from '../features/tasks/screens/EditTaskScreen';
import { MyTasksScreen } from '../features/tasks/screens/MyTasksScreen';
import { ProjectTasksScreen } from '../features/tasks/screens/ProjectTasksScreen';
import { TaskAssignmentsScreen } from '../features/tasks/screens/TaskAssignmentsScreen';
import { TaskDetailsScreen } from '../features/tasks/screens/TaskDetailsScreen';
import { CalendarEventDetailScreen } from '../features/milestones-calendar/screens/CalendarEventDetailScreen';
import { CalendarScreen } from '../features/milestones-calendar/screens/CalendarScreen';
import { CreateMilestoneScreen } from '../features/milestones-calendar/screens/CreateMilestoneScreen';
import { MilestoneDetailScreen } from '../features/milestones-calendar/screens/MilestoneDetailScreen';
import { MilestonesDirectoryScreen } from '../features/milestones-calendar/screens/MilestonesDirectoryScreen';
import { ProjectTimelineScreen } from '../features/milestones-calendar/screens/ProjectTimelineScreen';
import { AvailabilityCalendarScreen } from '../features/availability/screens/AvailabilityCalendarScreen';
import { MemberAvailabilityScreen } from '../features/availability/screens/MemberAvailabilityScreen';
import { MyAvailabilityScreen } from '../features/availability/screens/MyAvailabilityScreen';
import { CommunicationScreen } from '../features/communication/screens/CommunicationScreen';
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
  const [selectedMembershipId, setSelectedMembershipId] = useState<string>('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string>('');
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [selectedResponsibilityId, setSelectedResponsibilityId] = useState<string>('');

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
          onPeople={() => setAuthRoute('people-directory')}
          onGroups={() => setAuthRoute('groups-directory')}
          onProjects={() => setAuthRoute('projects-directory')}
          onMyTasks={() => setAuthRoute('my-tasks')}
          onCalendar={() => setAuthRoute('calendar')}
          onMilestones={() => setAuthRoute('milestones-directory')}
          onAvailability={() => setAuthRoute('my-availability')}
          onCommunication={() => setAuthRoute('communication')}
          onResponsibilities={() => setAuthRoute('responsibilities-directory')}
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
          onSelectMember={(membershipId) => {
            setSelectedMembershipId(membershipId);
            setAuthRoute('member-profile');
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
      {authRoute === 'people-directory' && (
        <PeopleDirectoryScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
          onSelectPerson={(membershipId) => {
            setSelectedMembershipId(membershipId);
            setAuthRoute('member-profile');
          }}
        />
      )}
      {authRoute === 'member-profile' && (
        <MemberProfileScreen
          workspaceId={currentWorkspaceId}
          membershipId={selectedMembershipId}
          onBack={() => setAuthRoute('people-directory')}
          onSelectGroup={(groupId) => {
            setSelectedGroupId(groupId);
            setAuthRoute('group-detail');
          }}
        />
      )}
      {authRoute === 'groups-directory' && (
        <GroupsDirectoryScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
          onCreateGroup={() => setAuthRoute('group-create')}
          onSelectGroup={(groupId) => {
            setSelectedGroupId(groupId);
            setAuthRoute('group-detail');
          }}
        />
      )}
      {authRoute === 'group-create' && (
        <CreateGroupScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('groups-directory')}
          onCreated={(groupId) => {
            setSelectedGroupId(groupId);
            setAuthRoute('group-detail');
          }}
        />
      )}
      {authRoute === 'group-detail' && (
        <GroupDetailScreen
          workspaceId={currentWorkspaceId}
          groupId={selectedGroupId}
          onBack={() => setAuthRoute('groups-directory')}
          onMembers={() => setAuthRoute('group-members')}
          onEdit={() => setAuthRoute('group-edit')}
        />
      )}
      {authRoute === 'group-members' && (
        <GroupMembersScreen
          workspaceId={currentWorkspaceId}
          groupId={selectedGroupId}
          onBack={() => setAuthRoute('group-detail')}
          onSelectPerson={(membershipId) => {
            setSelectedMembershipId(membershipId);
            setAuthRoute('member-profile');
          }}
        />
      )}
      {authRoute === 'group-edit' && (
        <EditGroupScreen
          workspaceId={currentWorkspaceId}
          groupId={selectedGroupId}
          onBack={() => setAuthRoute('group-detail')}
        />
      )}
      {authRoute === 'projects-directory' && (
        <ProjectsDirectoryScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
          onCreateProject={() => setAuthRoute('project-create')}
          onSelectProject={(projectId) => {
            setSelectedProjectId(projectId);
            setAuthRoute('project-overview');
          }}
        />
      )}
      {authRoute === 'project-create' && (
        <CreateProjectScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('projects-directory')}
          onCreated={(projectId) => {
            setSelectedProjectId(projectId);
            setAuthRoute('project-overview');
          }}
        />
      )}
      {authRoute === 'project-overview' && (
        <ProjectOverviewScreen
          workspaceId={currentWorkspaceId}
          projectId={selectedProjectId}
          onBack={() => setAuthRoute('projects-directory')}
          onMembers={() => setAuthRoute('project-members')}
          onTasks={() => setAuthRoute('project-tasks')}
          onTimeline={() => setAuthRoute('project-timeline')}
          onResponsibilities={() => setAuthRoute('project-responsibilities')}
          onEdit={() => setAuthRoute('project-edit')}
        />
      )}
      {authRoute === 'project-edit' && (
        <EditProjectScreen
          workspaceId={currentWorkspaceId}
          projectId={selectedProjectId}
          onBack={() => setAuthRoute('project-overview')}
        />
      )}
      {authRoute === 'project-members' && (
        <ProjectMembersScreen
          workspaceId={currentWorkspaceId}
          projectId={selectedProjectId}
          onBack={() => setAuthRoute('project-overview')}
          onSelectPerson={(membershipId) => {
            setSelectedMembershipId(membershipId);
            setAuthRoute('member-profile');
          }}
          onLeftProject={() => setAuthRoute('projects-directory')}
        />
      )}
      {authRoute === 'project-responsibilities' && (
        <ProjectResponsibilitiesScreen
          workspaceId={currentWorkspaceId}
          projectId={selectedProjectId}
          onBack={() => setAuthRoute('project-overview')}
          onSelectResponsibility={(respId) => {
            setSelectedResponsibilityId(respId);
            setAuthRoute('responsibility-detail');
          }}
        />
      )}
      {authRoute === 'my-tasks' && (
        <MyTasksScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
          onSelectTask={(taskId) => {
            setSelectedTaskId(taskId);
            setAuthRoute('task-details');
          }}
        />
      )}
      {authRoute === 'project-tasks' && (
        <ProjectTasksScreen
          workspaceId={currentWorkspaceId}
          projectId={selectedProjectId}
          onBack={() => setAuthRoute('project-overview')}
          onCreateTask={() => setAuthRoute('task-create')}
          onSelectTask={(taskId) => {
            setSelectedTaskId(taskId);
            setAuthRoute('task-details');
          }}
        />
      )}
      {authRoute === 'task-create' && (
        <CreateTaskScreen
          workspaceId={currentWorkspaceId}
          projectId={selectedProjectId}
          onBack={() => setAuthRoute('project-tasks')}
          onCreated={(taskId) => {
            setSelectedTaskId(taskId);
            setAuthRoute('task-details');
          }}
        />
      )}
      {authRoute === 'task-details' && (
        <TaskDetailsScreen
          workspaceId={currentWorkspaceId}
          taskId={selectedTaskId}
          onBack={() => setAuthRoute('project-tasks')}
          onEdit={() => setAuthRoute('task-edit')}
          onAssignments={() => setAuthRoute('task-assignments')}
          onSelectSubtask={(subId) => {
            setSelectedTaskId(subId);
            setAuthRoute('task-details');
          }}
        />
      )}
      {authRoute === 'task-edit' && (
        <EditTaskScreen
          workspaceId={currentWorkspaceId}
          taskId={selectedTaskId}
          onBack={() => setAuthRoute('task-details')}
        />
      )}
      {authRoute === 'task-assignments' && (
        <TaskAssignmentsScreen
          workspaceId={currentWorkspaceId}
          taskId={selectedTaskId}
          onBack={() => setAuthRoute('task-details')}
        />
      )}
      {authRoute === 'responsibilities-directory' && (
        <ResponsibilitiesDirectoryScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
          onCreateResponsibility={() => setAuthRoute('responsibility-create')}
          onSelectResponsibility={(respId) => {
            setSelectedResponsibilityId(respId);
            setAuthRoute('responsibility-detail');
          }}
        />
      )}
      {authRoute === 'responsibility-create' && (
        <CreateResponsibilityScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('responsibilities-directory')}
          onCreated={(respId) => {
            setSelectedResponsibilityId(respId);
            setAuthRoute('responsibility-detail');
          }}
        />
      )}
      {authRoute === 'responsibility-detail' && (
        <ResponsibilityDetailScreen
          workspaceId={currentWorkspaceId}
          responsibilityId={selectedResponsibilityId}
          onBack={() => setAuthRoute('responsibilities-directory')}
          onEdit={() => setAuthRoute('responsibility-edit')}
          onSelectPerson={(membershipId) => {
            setSelectedMembershipId(membershipId);
            setAuthRoute('member-profile');
          }}
        />
      )}
      {authRoute === 'responsibility-edit' && (
        <EditResponsibilityScreen
          workspaceId={currentWorkspaceId}
          responsibilityId={selectedResponsibilityId}
          onBack={() => setAuthRoute('responsibility-detail')}
        />
      )}
      {authRoute === 'calendar' && (
        <CalendarScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
          onOpenMilestone={(milestoneId) => {
            setSelectedMilestoneId(milestoneId);
            setAuthRoute('milestone-detail');
          }}
          onOpenTask={(taskId) => {
            setSelectedTaskId(taskId);
            setAuthRoute('task-details');
          }}
          onOpenEvent={(eventId) => {
            setSelectedEventId(eventId);
            setAuthRoute('calendar-event-detail');
          }}
        />
      )}
      {authRoute === 'calendar-event-detail' && (
        <CalendarEventDetailScreen
          workspaceId={currentWorkspaceId}
          eventId={selectedEventId}
          onBack={() => setAuthRoute('calendar')}
        />
      )}
      {authRoute === 'milestones-directory' && (
        <MilestonesDirectoryScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
          onSelectMilestone={(milestoneId) => {
            setSelectedMilestoneId(milestoneId);
            setAuthRoute('milestone-detail');
          }}
        />
      )}
      {authRoute === 'project-timeline' && (
        <ProjectTimelineScreen
          workspaceId={currentWorkspaceId}
          projectId={selectedProjectId}
          onBack={() => setAuthRoute('project-overview')}
          onCreateMilestone={() => setAuthRoute('milestone-create')}
          onSelectMilestone={(milestoneId) => {
            setSelectedMilestoneId(milestoneId);
            setAuthRoute('milestone-detail');
          }}
          onSelectTask={(taskId) => {
            setSelectedTaskId(taskId);
            setAuthRoute('task-details');
          }}
        />
      )}
      {authRoute === 'milestone-detail' && (
        <MilestoneDetailScreen
          workspaceId={currentWorkspaceId}
          milestoneId={selectedMilestoneId}
          onBack={() => setAuthRoute('milestones-directory')}
          onSelectTask={(taskId) => {
            setSelectedTaskId(taskId);
            setAuthRoute('task-details');
          }}
        />
      )}
      {authRoute === 'milestone-create' && (
        <CreateMilestoneScreen
          workspaceId={currentWorkspaceId}
          projectId={selectedProjectId}
          onBack={() => setAuthRoute('project-timeline')}
          onCreated={(milestoneId) => {
            setSelectedMilestoneId(milestoneId);
            setAuthRoute('milestone-detail');
          }}
        />
      )}
      {authRoute === 'my-availability' && (
        <MyAvailabilityScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
          onTeamCalendar={() => setAuthRoute('availability-calendar')}
        />
      )}
      {authRoute === 'availability-calendar' && (
        <AvailabilityCalendarScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('my-availability')}
          onSelectMember={(membershipId) => {
            setSelectedMembershipId(membershipId);
            setAuthRoute('member-availability');
          }}
        />
      )}
      {authRoute === 'member-availability' && (
        <MemberAvailabilityScreen
          workspaceId={currentWorkspaceId}
          membershipId={selectedMembershipId}
          onBack={() => setAuthRoute('availability-calendar')}
        />
      )}
      {authRoute === 'communication' && (
        <CommunicationScreen
          workspaceId={currentWorkspaceId}
          onBack={() => setAuthRoute('workspace-overview')}
        />
      )}
      <StatusBar style="auto" />
    </>
  );
}
