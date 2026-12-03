import type { NextFunction, Request, Response } from 'express';
import type { PermissionKey, PermissionScopeType } from '@bitone/types';
import { ForbiddenError, UnauthorizedError } from '../errors/app-error.js';
import { logger } from '../lib/logger.js';
import {
  evaluatePermissions,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  type EvaluationScopeTarget,
  type PermissionEvaluationResult,
} from '../modules/rbac/permission-evaluator.js';
import { rbacRepository } from '../modules/rbac/rbac.repository.js';

export type ScopeResolver = (req: Request) => EvaluationScopeTarget;

export interface PermissionMiddlewareOptions {
  scopeResolver?: ScopeResolver;
}

const DEFAULT_SCOPE: EvaluationScopeTarget = {
  scopeType: 'platform',
  scopeId: null,
};

async function resolveEvaluationForRequest(
  req: Request,
  target: EvaluationScopeTarget,
): Promise<PermissionEvaluationResult> {
  if (!req.auth) {
    throw new UnauthorizedError('Authentication required');
  }

  if (
    req.authz &&
    req.authz.userId === req.auth.userId &&
    req.authz.scopeType === target.scopeType &&
    req.authz.scopeId === target.scopeId
  ) {
    return {
      userId: req.authz.userId,
      scopeType: req.authz.scopeType,
      scopeId: req.authz.scopeId,
      allowed: req.authz.permissions,
      denied: req.authz.deniedPermissions,
      effectivePermissions: Array.from(req.authz.permissions),
      deniedPermissions: Array.from(req.authz.deniedPermissions),
      matchingAssignmentIds: [],
    };
  }

  const assignments = await rbacRepository.findActiveUserAssignmentsWithPermissions(
    req.auth.userId,
  );
  const result = evaluatePermissions(req.auth.userId, assignments, target);

  req.authz = {
    userId: req.auth.userId,
    scopeType: target.scopeType,
    scopeId: target.scopeId,
    permissions: result.allowed,
    deniedPermissions: result.denied,
  };

  return result;
}

async function recordDeniedAccess(
  req: Request,
  requiredPermissions: readonly string[],
  target: EvaluationScopeTarget,
): Promise<void> {
  const actorUserId = req.auth?.userId ?? null;
  logger.warn('Authorization denied', {
    requestId: req.requestId,
    actorUserId,
    requiredPermissions,
    scopeType: target.scopeType,
    scopeId: target.scopeId,
    path: req.originalUrl,
    method: req.method,
  });

  try {
    await rbacRepository.createAuditLog({
      actorUserId,
      action: 'permission.denied',
      targetType: 'permission',
      targetId: requiredPermissions.join(','),
      scopeType: target.scopeType as PermissionScopeType,
      scopeId: target.scopeId,
      outcome: 'denied',
      metadata: {
        method: req.method,
        path: req.originalUrl,
      },
      requestId: req.requestId ?? null,
    });
  } catch (err) {
    logger.error('Failed to persist authorization denial audit log', {
      err,
      requestId: req.requestId,
    });
  }
}

export function requirePermission(
  permissionKey: PermissionKey | string,
  options?: PermissionMiddlewareOptions,
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const target = options?.scopeResolver ? options.scopeResolver(req) : DEFAULT_SCOPE;
    const evaluation = await resolveEvaluationForRequest(req, target);

    if (!hasPermission(evaluation, permissionKey)) {
      await recordDeniedAccess(req, [permissionKey], target);
      throw new ForbiddenError('You do not have permission to perform this action');
    }

    next();
  };
}

export function requireAnyPermission(
  permissionKeys: readonly (PermissionKey | string)[],
  options?: PermissionMiddlewareOptions,
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const target = options?.scopeResolver ? options.scopeResolver(req) : DEFAULT_SCOPE;
    const evaluation = await resolveEvaluationForRequest(req, target);

    if (!hasAnyPermission(evaluation, permissionKeys)) {
      await recordDeniedAccess(req, permissionKeys, target);
      throw new ForbiddenError('You do not have permission to perform this action');
    }

    next();
  };
}

export function requireAllPermissions(
  permissionKeys: readonly (PermissionKey | string)[],
  options?: PermissionMiddlewareOptions,
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const target = options?.scopeResolver ? options.scopeResolver(req) : DEFAULT_SCOPE;
    const evaluation = await resolveEvaluationForRequest(req, target);

    if (!hasAllPermissions(evaluation, permissionKeys)) {
      await recordDeniedAccess(req, permissionKeys, target);
      throw new ForbiddenError('You do not have permission to perform this action');
    }

    next();
  };
}
