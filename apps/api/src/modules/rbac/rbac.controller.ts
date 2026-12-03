import type { Request, Response } from 'express';
import {
  assignUserRoleSchema,
  auditLogQuerySchema,
  createApiSuccessResponse,
  createRoleSchema,
  effectivePermissionsQuerySchema,
  roleQuerySchema,
  setRolePermissionsSchema,
  updateRoleSchema,
} from '@bitone/shared';
import { UnauthorizedError } from '../../errors/app-error.js';
import { rbacService } from './rbac.service.js';

function getActorUserId(req: Request): string {
  if (!req.auth) {
    throw new UnauthorizedError('Authentication required');
  }
  return req.auth.userId;
}

export const rbacController = {
  async listPermissions(req: Request, res: Response): Promise<void> {
    const permissions = await rbacService.listPermissions();
    res.status(200).json(createApiSuccessResponse({ permissions }, req.requestId));
  },

  async listRoles(req: Request, res: Response): Promise<void> {
    const query = roleQuerySchema.parse(req.query);
    const roles = await rbacService.listRoles(query);
    res.status(200).json(createApiSuccessResponse({ roles }, req.requestId));
  },

  async getRole(req: Request, res: Response): Promise<void> {
    const role = await rbacService.getRoleById(req.params.id as string);
    res.status(200).json(createApiSuccessResponse({ role }, req.requestId));
  },

  async createRole(req: Request, res: Response): Promise<void> {
    const actorUserId = getActorUserId(req);
    const input = createRoleSchema.parse(req.body);
    const role = await rbacService.createRole(actorUserId, input, req.requestId);
    res.status(201).json(createApiSuccessResponse({ role }, req.requestId));
  },

  async updateRole(req: Request, res: Response): Promise<void> {
    const actorUserId = getActorUserId(req);
    const input = updateRoleSchema.parse(req.body);
    const role = await rbacService.updateRole(
      actorUserId,
      req.params.id as string,
      input,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ role }, req.requestId));
  },

  async deleteRole(req: Request, res: Response): Promise<void> {
    const actorUserId = getActorUserId(req);
    await rbacService.deleteRole(actorUserId, req.params.id as string, req.requestId);
    res.status(200).json(createApiSuccessResponse({ message: 'Role deleted' }, req.requestId));
  },

  async setRolePermissions(req: Request, res: Response): Promise<void> {
    const actorUserId = getActorUserId(req);
    const input = setRolePermissionsSchema.parse(req.body);
    const role = await rbacService.setRolePermissions(
      actorUserId,
      req.params.id as string,
      input,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ role }, req.requestId));
  },

  async listUserRoles(req: Request, res: Response): Promise<void> {
    const assignments = await rbacService.listUserRoles(req.params.userId as string);
    res.status(200).json(createApiSuccessResponse({ assignments }, req.requestId));
  },

  async assignUserRole(req: Request, res: Response): Promise<void> {
    const actorUserId = getActorUserId(req);
    const input = assignUserRoleSchema.parse(req.body);
    const assignment = await rbacService.assignUserRole(
      actorUserId,
      req.params.userId as string,
      input,
      req.requestId,
    );
    res.status(201).json(createApiSuccessResponse({ assignment }, req.requestId));
  },

  async revokeUserRole(req: Request, res: Response): Promise<void> {
    const actorUserId = getActorUserId(req);
    await rbacService.revokeUserRole(
      actorUserId,
      req.params.userId as string,
      req.params.assignmentId as string,
      req.requestId,
    );
    res
      .status(200)
      .json(createApiSuccessResponse({ message: 'Role assignment revoked' }, req.requestId));
  },

  async getMyEffectivePermissions(req: Request, res: Response): Promise<void> {
    const actorUserId = getActorUserId(req);
    const query = effectivePermissionsQuerySchema.parse(req.query);
    const result = await rbacService.getEffectivePermissions(actorUserId, query);
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async listAuditLogs(req: Request, res: Response): Promise<void> {
    const query = auditLogQuerySchema.parse(req.query);
    const result = await rbacService.listAuditLogs(query);
    res.status(200).json({
      data: result.data,
      meta: result.meta,
      ...(req.requestId ? { requestId: req.requestId } : {}),
    });
  },
};
