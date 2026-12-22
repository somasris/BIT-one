import { z } from 'zod';
import type {
  PermissionDefinition,
  PermissionKey,
  PermissionScopeType,
  SystemRoleKey,
} from '@bitone/types';

export const PERMISSION_SCOPES = [
  'platform',
  'workspace',
  'group',
  'project',
  'task',
  'channel',
] as const satisfies readonly PermissionScopeType[];

export const PERMISSION_EFFECTS = ['allow', 'deny'] as const;

export const SCOPE_INHERITANCE_PARENTS: Record<
  PermissionScopeType,
  readonly PermissionScopeType[]
> = {
  platform: [],
  workspace: ['platform'],
  group: ['workspace', 'platform'],
  project: ['workspace', 'platform'],
  task: ['project', 'workspace', 'platform'],
  channel: ['workspace', 'platform'],
};

function definePermission(
  key: PermissionKey,
  description: string,
  scopeTypes: readonly PermissionScopeType[],
): PermissionDefinition {
  const [resource, action] = key.split(':') as [string, string];
  return {
    key,
    resource,
    action,
    description,
    scopeTypes,
    isSystem: true,
  };
}

export const PERMISSION_REGISTRY: readonly PermissionDefinition[] = [
  // Users
  definePermission('user:read', 'View user profiles and directory information', [
    'platform',
    'workspace',
  ]),
  definePermission('user:update', 'Update user accounts and status', ['platform', 'workspace']),
  definePermission('user:deactivate', 'Deactivate user accounts', ['platform']),

  // Roles
  definePermission('role:read', 'View roles and their assigned permissions', [
    'platform',
    'workspace',
    'group',
    'project',
  ]),
  definePermission('role:create', 'Create custom roles', ['platform', 'workspace']),
  definePermission('role:update', 'Update custom role details', ['platform', 'workspace']),
  definePermission('role:delete', 'Delete or deactivate custom roles', ['platform', 'workspace']),
  definePermission('role:assign', 'Assign or revoke roles for users', [
    'platform',
    'workspace',
    'group',
    'project',
  ]),

  // Permissions
  definePermission('permission:read', 'View the permission registry', ['platform', 'workspace']),
  definePermission('permission:assign', 'Assign or revoke permissions on roles', [
    'platform',
    'workspace',
  ]),

  // Audit
  definePermission('audit:read', 'View authorization audit logs', ['platform', 'workspace']),

  // Future Module 4+: Workspaces
  definePermission('workspace:read', 'View workspace details and settings', [
    'platform',
    'workspace',
  ]),
  definePermission('workspace:create', 'Create new workspaces', ['platform']),
  definePermission('workspace:update', 'Update workspace settings', ['platform', 'workspace']),
  definePermission('workspace:delete', 'Delete or archive workspaces', ['platform', 'workspace']),
  definePermission('workspace:manage_members', 'Manage workspace memberships and invitations', [
    'platform',
    'workspace',
  ]),

  // Future Module 5+: Groups
  definePermission('group:read', 'View groups and group memberships', ['workspace', 'group']),
  definePermission('group:create', 'Create groups in a workspace', ['workspace']),
  definePermission('group:update', 'Update group details', ['workspace', 'group']),
  definePermission('group:delete', 'Delete groups', ['workspace', 'group']),
  definePermission('group:manage_members', 'Add or remove group members', ['workspace', 'group']),

  // Future Module 6+: Responsibilities (distinct from Admin privileges)
  definePermission(
    'responsibility:read',
    'View operational responsibilities and In-Charge assignments',
    ['workspace', 'group', 'project'],
  ),
  definePermission('responsibility:assign', 'Assign operational responsibilities', [
    'workspace',
    'group',
    'project',
  ]),

  // Future Module 7+: Projects
  definePermission('project:read', 'View projects', ['workspace', 'group', 'project']),
  definePermission('project:create', 'Create projects', ['workspace', 'group']),
  definePermission('project:update', 'Update project details', ['workspace', 'project']),
  definePermission('project:delete', 'Delete or archive projects', ['workspace', 'project']),
  definePermission('project:manage_members', 'Add or remove project members', [
    'workspace',
    'project',
  ]),

  // Future Module 8+: Tasks
  definePermission('task:read', 'View tasks', ['workspace', 'project', 'task']),
  definePermission('task:create', 'Create tasks', ['workspace', 'project']),
  definePermission('task:update', 'Update tasks', ['workspace', 'project', 'task']),
  definePermission('task:delete', 'Delete tasks', ['workspace', 'project', 'task']),
  definePermission('task:assign', 'Assign tasks to members', ['workspace', 'project', 'task']),

  // Module 9: Milestones & Calendar
  definePermission('milestone:read', 'View project milestones and timelines', [
    'workspace',
    'project',
  ]),
  definePermission('milestone:create', 'Create project milestones', ['workspace', 'project']),
  definePermission('milestone:update', 'Update project milestones', ['workspace', 'project']),
  definePermission('milestone:delete', 'Archive or delete project milestones', [
    'workspace',
    'project',
  ]),
  definePermission('calendar:read', 'View workspace and project calendars', [
    'workspace',
    'project',
  ]),
  definePermission('calendar:create', 'Create custom calendar events', ['workspace', 'project']),
  definePermission('calendar:update', 'Update custom calendar events', ['workspace', 'project']),
  definePermission('calendar:delete', 'Delete custom calendar events', ['workspace', 'project']),

  // Module 10: Availability
  definePermission('availability:read', 'View workspace and member availability', ['workspace']),
  definePermission('availability:manage_own', 'Manage own weekly schedule and availability exceptions', [
    'workspace',
  ]),

  // Module 11: Communication
  definePermission('communication:read', 'View accessible communication channels and messages', [
    'workspace',
    'group',
    'project',
    'channel',
  ]),
  definePermission('communication:create', 'Send messages, replies, reactions, and attachments', [
    'workspace',
    'group',
    'project',
    'channel',
  ]),
  definePermission('communication:update', 'Edit own messages in accessible channels', [
    'workspace',
    'group',
    'project',
    'channel',
  ]),
  definePermission('communication:delete', 'Delete messages in accessible channels', [
    'workspace',
    'group',
    'project',
    'channel',
  ]),
  definePermission('communication:manage_members', 'Add or remove private channel members', [
    'workspace',
    'channel',
  ]),
  definePermission('communication:manage_channels', 'Create, edit, and archive communication channels', [
    'workspace',
    'group',
    'project',
    'channel',
  ]),

  // Future Module 11+: Communication
  definePermission('channel:read', 'View communication channels', ['workspace', 'channel']),
  definePermission('channel:create', 'Create communication channels', ['workspace']),
  definePermission('message:send', 'Send messages in accessible channels', [
    'workspace',
    'channel',
  ]),

  // Future Module 17+: Administration
  definePermission('admin:access', 'Access administrative dashboards and tools', [
    'platform',
    'workspace',
  ]),
] as const;

export const PERMISSION_REGISTRY_MAP: ReadonlyMap<string, PermissionDefinition> = new Map(
  PERMISSION_REGISTRY.map((p) => [p.key, p]),
);

export function isRegisteredPermission(key: string): key is PermissionKey {
  return PERMISSION_REGISTRY_MAP.has(key);
}

export interface SystemRoleDefinition {
  key: SystemRoleKey;
  name: string;
  description: string;
  scopeType: PermissionScopeType;
  permissions: readonly PermissionKey[];
}

export const SYSTEM_ROLE_DEFINITIONS: readonly SystemRoleDefinition[] = [
  {
    key: 'platform_admin',
    name: 'Platform Admin',
    description: 'Full platform-level administrative and authorization control.',
    scopeType: 'platform',
    permissions: PERMISSION_REGISTRY.map((p) => p.key),
  },
  {
    key: 'workspace_owner',
    name: 'Workspace Owner',
    description: 'Full control over a workspace, its roles, members, and resources.',
    scopeType: 'workspace',
    permissions: [
      'user:read',
      'user:update',
      'role:read',
      'role:create',
      'role:update',
      'role:delete',
      'role:assign',
      'permission:read',
      'permission:assign',
      'audit:read',
      'workspace:read',
      'workspace:update',
      'workspace:delete',
      'workspace:manage_members',
      'group:read',
      'group:create',
      'group:update',
      'group:delete',
      'group:manage_members',
      'responsibility:read',
      'responsibility:assign',
      'project:read',
      'project:create',
      'project:update',
      'project:delete',
      'project:manage_members',
      'task:read',
      'task:create',
      'task:update',
      'task:delete',
      'task:assign',
      'milestone:read',
      'milestone:create',
      'milestone:update',
      'milestone:delete',
      'calendar:read',
      'calendar:create',
      'calendar:update',
      'calendar:delete',
      'availability:read',
      'availability:manage_own',
      'communication:read',
      'communication:create',
      'communication:update',
      'communication:delete',
      'communication:manage_members',
      'communication:manage_channels',
      'channel:read',
      'channel:create',
      'message:send',
      'admin:access',
    ],
  },
  {
    key: 'workspace_admin',
    name: 'Workspace Admin',
    description: 'Manage workspace members, groups, projects, and role assignments.',
    scopeType: 'workspace',
    permissions: [
      'user:read',
      'role:read',
      'role:assign',
      'permission:read',
      'audit:read',
      'workspace:read',
      'workspace:update',
      'workspace:manage_members',
      'group:read',
      'group:create',
      'group:update',
      'group:delete',
      'group:manage_members',
      'responsibility:read',
      'responsibility:assign',
      'project:read',
      'project:create',
      'project:update',
      'project:delete',
      'project:manage_members',
      'task:read',
      'task:create',
      'task:update',
      'task:delete',
      'task:assign',
      'milestone:read',
      'milestone:create',
      'milestone:update',
      'milestone:delete',
      'calendar:read',
      'calendar:create',
      'calendar:update',
      'calendar:delete',
      'availability:read',
      'availability:manage_own',
      'communication:read',
      'communication:create',
      'communication:update',
      'communication:delete',
      'communication:manage_members',
      'communication:manage_channels',
      'channel:read',
      'channel:create',
      'message:send',
      'admin:access',
    ],
  },
  {
    key: 'workspace_member',
    name: 'Workspace Member',
    description: 'Standard workspace participant with read and work collaboration permissions.',
    scopeType: 'workspace',
    permissions: [
      'user:read',
      'workspace:read',
      'group:read',
      'responsibility:read',
      'project:read',
      'task:read',
      'task:create',
      'task:update',
      'milestone:read',
      'milestone:create',
      'milestone:update',
      'calendar:read',
      'calendar:create',
      'calendar:update',
      'availability:read',
      'availability:manage_own',
      'communication:read',
      'communication:create',
      'communication:update',
      'communication:delete',
      'communication:manage_channels',
      'channel:read',
      'message:send',
    ],
  },
  {
    key: 'workspace_viewer',
    name: 'Workspace Viewer',
    description: 'Read-only access to workspace resources.',
    scopeType: 'workspace',
    permissions: [
      'user:read',
      'workspace:read',
      'group:read',
      'responsibility:read',
      'project:read',
      'task:read',
      'milestone:read',
      'calendar:read',
      'availability:read',
      'communication:read',
      'channel:read',
    ],
  },
] as const;

export const permissionScopeSchema = z.enum(PERMISSION_SCOPES);
export const permissionEffectSchema = z.enum(PERMISSION_EFFECTS);

export const roleKeySchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z][a-z0-9_]{1,49}$/,
    'Role key must be 2–50 lowercase alphanumeric or underscore characters starting with a letter',
  );

export const roleNameSchema = z
  .string()
  .trim()
  .min(2, 'Role name must be at least 2 characters')
  .max(80);
export const roleDescriptionSchema = z.string().trim().max(300).nullable().optional();

export const createRoleSchema = z.object({
  key: roleKeySchema,
  name: roleNameSchema,
  description: roleDescriptionSchema,
  scopeType: permissionScopeSchema.default('platform'),
  scopeId: z.string().uuid().nullable().optional().default(null),
  permissionKeys: z.array(z.string().min(1)).max(100).optional().default([]),
});

export const updateRoleSchema = z
  .object({
    name: roleNameSchema.optional(),
    description: roleDescriptionSchema,
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const setRolePermissionsSchema = z.object({
  permissions: z
    .array(
      z.object({
        key: z.string().min(1),
        effect: permissionEffectSchema.default('allow'),
      }),
    )
    .max(200),
});

export const assignUserRoleSchema = z.object({
  roleId: z.string().uuid(),
  scopeType: permissionScopeSchema.default('platform'),
  scopeId: z.string().uuid().nullable().optional().default(null),
  expiresAt: z.string().datetime().nullable().optional().default(null),
});

export const roleQuerySchema = z.object({
  scopeType: permissionScopeSchema.optional(),
  scopeId: z.string().uuid().optional(),
  includeInactive: z.coerce.boolean().optional().default(false),
});

export const effectivePermissionsQuerySchema = z.object({
  scopeType: permissionScopeSchema.default('platform'),
  scopeId: z.string().uuid().optional(),
});

export const userIdParamSchema = z.object({
  userId: z.string().uuid(),
});

export const userRoleAssignmentParamsSchema = z.object({
  userId: z.string().uuid(),
  assignmentId: z.string().uuid(),
});

export const auditLogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  action: z.string().trim().min(1).optional(),
  outcome: z.enum(['allowed', 'denied', 'mutated']).optional(),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type SetRolePermissionsInput = z.infer<typeof setRolePermissionsSchema>;
export type AssignUserRoleInput = z.infer<typeof assignUserRoleSchema>;
