export const APP_NAME = 'BITone' as const;
export const INITIAL_WORKSPACE_NAME = 'PS Core' as const;
export const API_VERSION = 'v1' as const;

export type HealthStatus = 'ok' | 'degraded';
export type ReadinessCheckStatus = 'up' | 'down';

export interface HealthResponse {
  status: HealthStatus;
  service: string;
  workspace: string;
  timestamp: string;
}

export interface ReadinessResponse extends HealthResponse {
  checks: {
    database: ReadinessCheckStatus;
  };
}

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  BAD_REQUEST: 'BAD_REQUEST',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export interface ApiErrorResponse {
  code: ErrorCode | string;
  message: string;
  details?: unknown;
  requestId?: string;
}

export interface ApiSuccessResponse<T> {
  data: T;
  requestId?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
  requestId?: string;
}

/**
 * Type-only placeholder for server-resolved workspace context (populated in Modules 2–4).
 * Workspace IDs must always be resolved server-side from authenticated membership.
 */
export interface WorkspaceContext {
  workspaceId: string;
  userId: string;
  membershipId: string;
}

export type AuthClientType = 'web' | 'mobile';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  isActive: boolean;
  emailVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthenticatedIdentity {
  userId: string;
  sessionId: string;
  email: string;
}

export interface AuthSessionSummary {
  id: string;
  clientType: AuthClientType | string;
  userAgent: string | null;
  ipAddress: string | null;
  lastUsedAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface AuthTokens {
  accessToken: string;
  expiresInSeconds: number;
  refreshToken?: string;
}

export interface AuthSessionResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface AuthMeResponse {
  user: AuthUser;
}

export interface AuthSessionsResponse {
  sessions: AuthSessionSummary[];
}

export interface MessageResponse {
  message: string;
}

export type PermissionScopeType =
  'platform' | 'workspace' | 'group' | 'project' | 'task' | 'channel';

export type PermissionEffect = 'allow' | 'deny';

export type SystemRoleKey =
  | 'platform_admin'
  | 'workspace_owner'
  | 'workspace_admin'
  | 'workspace_member'
  | 'workspace_viewer';

export type PermissionKey =
  | 'user:read'
  | 'user:update'
  | 'user:deactivate'
  | 'role:read'
  | 'role:create'
  | 'role:update'
  | 'role:delete'
  | 'role:assign'
  | 'permission:read'
  | 'permission:assign'
  | 'audit:read'
  | 'workspace:read'
  | 'workspace:create'
  | 'workspace:update'
  | 'workspace:delete'
  | 'workspace:manage_members'
  | 'group:read'
  | 'group:create'
  | 'group:update'
  | 'group:delete'
  | 'group:manage_members'
  | 'responsibility:read'
  | 'responsibility:assign'
  | 'project:read'
  | 'project:create'
  | 'project:update'
  | 'project:delete'
  | 'project:manage_members'
  | 'task:read'
  | 'task:create'
  | 'task:update'
  | 'task:delete'
  | 'task:assign'
  | 'channel:read'
  | 'channel:create'
  | 'message:send'
  | 'admin:access';

export interface PermissionDefinition {
  key: PermissionKey;
  resource: string;
  action: string;
  description: string;
  scopeTypes: readonly PermissionScopeType[];
  isSystem: boolean;
}

export interface PermissionDto {
  id: string;
  key: PermissionKey | string;
  resource: string;
  action: string;
  description: string;
  scopeTypes: PermissionScopeType[];
  isSystem: boolean;
}

export interface RoleSummaryDto {
  id: string;
  key: string;
  name: string;
  description: string | null;
  scopeType: PermissionScopeType;
  scopeId: string | null;
  isSystem: boolean;
  isActive: boolean;
  permissionCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface RolePermissionDto {
  id: string;
  key: string;
  resource: string;
  action: string;
  description: string;
  effect: PermissionEffect;
}

export interface RoleDetailDto extends RoleSummaryDto {
  permissions: RolePermissionDto[];
}

export interface UserRoleAssignmentDto {
  id: string;
  userId: string;
  roleId: string;
  roleKey: string;
  roleName: string;
  scopeType: PermissionScopeType;
  scopeId: string | null;
  assignedByUserId: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface EffectivePermissionsResponse {
  userId: string;
  scopeType: PermissionScopeType;
  scopeId: string | null;
  permissions: string[];
  deniedPermissions: string[];
  assignments: UserRoleAssignmentDto[];
}

export interface AuthorizationAuditLogDto {
  id: string;
  actorUserId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  scopeType: PermissionScopeType | null;
  scopeId: string | null;
  outcome: 'allowed' | 'denied' | 'mutated';
  metadata: Record<string, unknown> | null;
  requestId: string | null;
  createdAt: string;
}

// Module 4: Workspace Management types

export type WorkspaceStatus = 'active' | 'inactive' | 'archived';
export type MembershipStatus = 'active' | 'suspended' | 'left' | 'removed';
export type InvitationStatus = 'pending' | 'accepted' | 'rejected' | 'revoked' | 'expired';

export interface WorkspaceSettingsDto {
  id: string;
  workspaceId: string;
  timezone: string;
  defaultMemberRoleKey: SystemRoleKey | string;
  allowMemberInvites: boolean;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceSummaryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: WorkspaceStatus | string;
  membershipId: string | null;
  membershipStatus: MembershipStatus | string | null;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceDetailDto extends WorkspaceSummaryDto {
  createdByUserId: string | null;
  deactivatedAt: string | null;
  settings: WorkspaceSettingsDto | null;
}

export interface WorkspaceMembershipDto {
  id: string;
  workspaceId: string;
  userId: string;
  email: string;
  displayName: string;
  status: MembershipStatus | string;
  roles: Array<{
    assignmentId: string;
    roleId: string;
    roleKey: string;
    roleName: string;
  }>;
  joinedAt: string;
  deactivatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceInvitationDto {
  id: string;
  workspaceId: string;
  email: string;
  roleId: string;
  roleKey: string;
  roleName: string;
  invitedByUserId: string | null;
  invitedByDisplayName: string | null;
  status: InvitationStatus | string;
  expiresAt: string;
  respondedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface UserPendingInvitationDto {
  id: string;
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  roleKey: string;
  roleName: string;
  invitedByDisplayName: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface WorkspaceSwitchResponse {
  context: WorkspaceContext;
  workspace: WorkspaceDetailDto;
  permissions: string[];
  deniedPermissions: string[];
}

// Module 5: People & Groups types

export type GroupVisibility = 'public' | 'private';
export type GroupStatus = 'active' | 'archived';
export type GroupMemberRole = 'member' | 'leader';

export interface PersonRoleSummaryDto {
  assignmentId: string;
  roleId: string;
  roleKey: string;
  roleName: string;
}

export interface PersonGroupSummaryDto {
  id: string;
  name: string;
  slug: string;
  visibility: GroupVisibility | string;
  status: GroupStatus | string;
  groupRole: GroupMemberRole | string;
}

export interface PersonDirectoryItemDto {
  membershipId: string;
  workspaceId: string;
  userId: string;
  email: string;
  displayName: string;
  status: MembershipStatus | string;
  jobTitle: string | null;
  department: string | null;
  location: string | null;
  roles: PersonRoleSummaryDto[];
  groupCount: number;
  joinedAt: string;
}

export interface PersonProfileDto extends PersonDirectoryItemDto {
  bio: string | null;
  groups: PersonGroupSummaryDto[];
  deactivatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GroupSummaryDto {
  id: string;
  workspaceId: string;
  name: string;
  slug: string;
  description: string | null;
  visibility: GroupVisibility | string;
  status: GroupStatus | string;
  memberCount: number;
  leaderCount: number;
  myGroupRole: GroupMemberRole | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GroupDetailDto extends GroupSummaryDto {
  createdByUserId: string | null;
}

export interface GroupMembershipDto {
  id: string;
  workspaceId: string;
  groupId: string;
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  jobTitle: string | null;
  department: string | null;
  role: GroupMemberRole | string;
  addedByUserId: string | null;
  joinedAt: string;
  createdAt: string;
  updatedAt: string;
}

// Module 6: Responsibility Management

export type ResponsibilityCategory =
  'functional' | 'operational' | 'coordination' | 'governance' | 'other';

export type ResponsibilityScopeType = 'workspace' | 'group' | 'project';

export type ResponsibilityStatus = 'active' | 'inactive' | 'archived';

export type ResponsibilityAssignmentStatus =
  'scheduled' | 'active' | 'ended' | 'transferred' | 'revoked';

export type ResponsibilityAssignmentEndReason =
  | 'manual_end'
  | 'transferred'
  | 'revoked'
  | 'member_removed'
  | 'member_left'
  | 'project_member_removed'
  | 'responsibility_archived'
  | 'expired';

export interface ResponsibilityAssigneeSummaryDto {
  assignmentId: string;
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  membershipStatus: MembershipStatus | string;
  isInCharge: boolean;
  status: ResponsibilityAssignmentStatus | string;
  startsAt: string;
  endsAt: string | null;
}

export interface ResponsibilityScopeSummaryDto {
  scopeType: ResponsibilityScopeType | string;
  scopeId: string | null;
  scopeName: string | null;
}

export interface ResponsibilitySummaryDto {
  id: string;
  workspaceId: string;
  name: string;
  slug: string;
  description: string | null;
  category: ResponsibilityCategory | string;
  typeLabel: string | null;
  scopeType: ResponsibilityScopeType | string;
  scopeId: string | null;
  scopeName: string | null;
  status: ResponsibilityStatus | string;
  allowMultipleAssignees: boolean;
  activeAssigneeCount: number;
  inCharge: ResponsibilityAssigneeSummaryDto | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResponsibilityDetailDto extends ResponsibilitySummaryDto {
  createdByUserId: string | null;
  activeAssignments: ResponsibilityAssignmentDto[];
}

export interface ResponsibilityAssignmentDto {
  id: string;
  workspaceId: string;
  responsibilityId: string;
  responsibilityName: string;
  responsibilitySlug: string;
  responsibilityCategory: ResponsibilityCategory | string;
  scopeType: ResponsibilityScopeType | string;
  scopeId: string | null;
  scopeName: string | null;
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  jobTitle: string | null;
  department: string | null;
  membershipStatus: MembershipStatus | string;
  isInCharge: boolean;
  status: ResponsibilityAssignmentStatus | string;
  startsAt: string;
  endsAt: string | null;
  endedAt: string | null;
  endReason: ResponsibilityAssignmentEndReason | string | null;
  notes: string | null;
  assignedByUserId: string | null;
  endedByUserId: string | null;
  transferredFromAssignmentId: string | null;
  createdAt: string;
  updatedAt: string;
}

// Module 7: Project Management

export type ProjectVisibility = 'public' | 'private';

export type ProjectStatus = 'planned' | 'active' | 'on_hold' | 'completed';

export type ProjectMemberRole = 'lead' | 'member' | 'viewer';

export type ProjectMembershipStatus = 'active' | 'removed';

export interface ProjectOwnerSummaryDto {
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  status: MembershipStatus | string;
}

export interface ProjectSummaryDto {
  id: string;
  workspaceId: string;
  name: string;
  slug: string;
  description: string | null;
  visibility: ProjectVisibility | string;
  status: ProjectStatus | string;
  isArchived: boolean;
  startDate: string | null;
  targetDate: string | null;
  completedAt: string | null;
  archivedAt: string | null;
  owner: ProjectOwnerSummaryDto | null;
  memberCount: number;
  leadCount: number;
  myProjectRole: ProjectMemberRole | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDetailDto extends ProjectSummaryDto {
  createdByUserId: string | null;
  responsibilityCount: number;
  inChargeSummary: ResponsibilityAssigneeSummaryDto | null;
}

export interface ProjectMembershipDto {
  id: string;
  workspaceId: string;
  projectId: string;
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  jobTitle: string | null;
  department: string | null;
  workspaceMembershipStatus: MembershipStatus | string;
  role: ProjectMemberRole | string;
  status: ProjectMembershipStatus | string;
  addedByUserId: string | null;
  removedByUserId: string | null;
  joinedAt: string;
  removedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// Module 8: Task Management

export type TaskStatus =
  | 'todo'
  | 'in_progress'
  | 'in_review'
  | 'blocked'
  | 'completed'
  | 'cancelled';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type TaskAssignmentStatus = 'active' | 'removed';

export interface TaskAssigneeSummaryDto {
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  workspaceMembershipStatus: MembershipStatus | string;
  assignedAt: string;
}

export interface TaskProjectSummaryDto {
  id: string;
  name: string;
  slug: string;
  visibility: ProjectVisibility | string;
  isArchived: boolean;
  myProjectRole: ProjectMemberRole | null;
}

export interface TaskSummaryDto {
  id: string;
  workspaceId: string;
  projectId: string;
  parentTaskId: string | null;
  title: string;
  description: string | null;
  status: TaskStatus | string;
  priority: TaskPriority | string;
  isArchived: boolean;
  isOverdue: boolean;
  startDate: string | null;
  dueDate: string | null;
  completedAt: string | null;
  archivedAt: string | null;
  createdByMembershipId: string | null;
  createdByUserId: string | null;
  createdByDisplayName: string | null;
  project: TaskProjectSummaryDto;
  assignees: TaskAssigneeSummaryDto[];
  subtaskCount: number;
  completedSubtaskCount: number;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskSubtaskDto {
  id: string;
  title: string;
  status: TaskStatus | string;
  priority: TaskPriority | string;
  isArchived: boolean;
  isOverdue: boolean;
  dueDate: string | null;
  completedAt: string | null;
  assignees: TaskAssigneeSummaryDto[];
}

export interface TaskDetailDto extends TaskSummaryDto {
  parentTask: { id: string; title: string } | null;
  subtasks: TaskSubtaskDto[];
}

export interface TaskAssignmentDto {
  id: string;
  workspaceId: string;
  taskId: string;
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  jobTitle: string | null;
  department: string | null;
  workspaceMembershipStatus: MembershipStatus | string;
  status: TaskAssignmentStatus | string;
  assignedByUserId: string | null;
  removedByUserId: string | null;
  assignedAt: string;
  removedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskCommentDto {
  id: string;
  workspaceId: string;
  taskId: string;
  authorMembershipId: string | null;
  authorUserId: string | null;
  authorDisplayName: string;
  authorEmail: string | null;
  body: string;
  editedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
