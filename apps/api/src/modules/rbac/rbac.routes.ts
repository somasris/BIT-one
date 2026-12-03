import { Router } from 'express';
import {
  assignUserRoleSchema,
  auditLogQuerySchema,
  createRoleSchema,
  effectivePermissionsQuerySchema,
  roleQuerySchema,
  setRolePermissionsSchema,
  updateRoleSchema,
  userIdParamSchema,
  userRoleAssignmentParamsSchema,
  uuidParamSchema,
} from '@bitone/shared';
import { requireAuth } from '../../middleware/require-auth.js';
import { requirePermission } from '../../middleware/require-permission.js';
import { validateRequest } from '../../middleware/validate.js';
import { rbacController } from './rbac.controller.js';

export const rbacRouter: Router = Router();

// Permission registry
rbacRouter.get(
  '/permissions',
  requireAuth,
  requirePermission('permission:read'),
  rbacController.listPermissions,
);

// Roles
rbacRouter.get(
  '/roles',
  requireAuth,
  requirePermission('role:read'),
  validateRequest({ query: roleQuerySchema }),
  rbacController.listRoles,
);

rbacRouter.get(
  '/roles/:id',
  requireAuth,
  requirePermission('role:read'),
  validateRequest({ params: uuidParamSchema }),
  rbacController.getRole,
);

rbacRouter.post(
  '/roles',
  requireAuth,
  requirePermission('role:create'),
  validateRequest({ body: createRoleSchema }),
  rbacController.createRole,
);

rbacRouter.patch(
  '/roles/:id',
  requireAuth,
  requirePermission('role:update'),
  validateRequest({ params: uuidParamSchema, body: updateRoleSchema }),
  rbacController.updateRole,
);

rbacRouter.delete(
  '/roles/:id',
  requireAuth,
  requirePermission('role:delete'),
  validateRequest({ params: uuidParamSchema }),
  rbacController.deleteRole,
);

rbacRouter.put(
  '/roles/:id/permissions',
  requireAuth,
  requirePermission('permission:assign'),
  validateRequest({ params: uuidParamSchema, body: setRolePermissionsSchema }),
  rbacController.setRolePermissions,
);

// User-role assignments
rbacRouter.get(
  '/users/:userId/roles',
  requireAuth,
  requirePermission('role:read'),
  validateRequest({ params: userIdParamSchema }),
  rbacController.listUserRoles,
);

rbacRouter.post(
  '/users/:userId/roles',
  requireAuth,
  requirePermission('role:assign'),
  validateRequest({ params: userIdParamSchema, body: assignUserRoleSchema }),
  rbacController.assignUserRole,
);

rbacRouter.delete(
  '/users/:userId/roles/:assignmentId',
  requireAuth,
  requirePermission('role:assign'),
  validateRequest({ params: userRoleAssignmentParamsSchema }),
  rbacController.revokeUserRole,
);

// Current user's effective permissions
rbacRouter.get(
  '/authz/me',
  requireAuth,
  validateRequest({ query: effectivePermissionsQuerySchema }),
  rbacController.getMyEffectivePermissions,
);

// Authorization audit logs
rbacRouter.get(
  '/authz/audit-logs',
  requireAuth,
  requirePermission('audit:read'),
  validateRequest({ query: auditLogQuerySchema }),
  rbacController.listAuditLogs,
);
