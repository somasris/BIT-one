import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors/app-error.js';
import { logger } from '../lib/logger.js';
import { prisma } from '../lib/prisma.js';

export interface RequireWorkspaceOptions {
  /**
   * When true, allows access to inactive workspaces (e.g., for reactivation by an owner).
   * Membership must still be active.
   */
  allowInactive?: boolean;
}

/**
 * Verifies that the authenticated user has an active WorkspaceMembership in the target
 * `:workspaceId` route parameter and populates immutable `req.workspace` (`WorkspaceContext`).
 */
export function requireWorkspace(options?: RequireWorkspaceOptions) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      throw new UnauthorizedError('Authentication required');
    }

    const rawWorkspaceId = req.params.workspaceId;
    const workspaceId = Array.isArray(rawWorkspaceId) ? rawWorkspaceId[0] : rawWorkspaceId;
    if (!workspaceId) {
      throw new ForbiddenError('Workspace access denied');
    }

    const membership = await prisma.workspaceMembership.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: req.auth.userId,
        },
      },
      include: {
        workspace: {
          select: {
            id: true,
            status: true,
            deletedAt: true,
          },
        },
      },
    });

    if (
      !membership ||
      membership.status !== 'active' ||
      membership.workspace.deletedAt !== null
    ) {
      logger.warn('Workspace access denied: missing or inactive membership', {
        requestId: req.requestId,
        actorUserId: req.auth.userId,
        workspaceId,
        path: req.originalUrl,
        method: req.method,
      });
      throw new ForbiddenError('You do not have active access to this workspace');
    }

    if (!options?.allowInactive && membership.workspace.status !== 'active') {
      logger.warn('Workspace access denied: workspace is inactive', {
        requestId: req.requestId,
        actorUserId: req.auth.userId,
        workspaceId,
        status: membership.workspace.status,
      });
      throw new ForbiddenError('Workspace is currently inactive');
    }

    req.workspace = {
      workspaceId: membership.workspace.id,
      userId: req.auth.userId,
      membershipId: membership.id,
    };

    next();
  };
}
