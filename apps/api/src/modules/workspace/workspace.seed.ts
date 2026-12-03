import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { PrismaClient } from '@prisma/client';
import { INITIAL_WORKSPACE_NAME } from '@bitone/types';
import { prisma } from '../../lib/prisma.js';
import { seedRbac } from '../rbac/rbac.seed.js';

export const INITIAL_WORKSPACE_SLUG = 'ps-core';

export interface SeedWorkspaceResult {
  workspaceId: string;
  created: boolean;
  ownerAssigned: boolean;
}

/**
 * Idempotently provisions the initial `PS Core` workspace and its default settings.
 * If `bootstrapAdminEmail` (or an existing `platform_admin`) exists, ensures they are
 * an active member with the `workspace_owner` role for `PS Core`.
 */
export async function seedInitialWorkspace(
  client: PrismaClient = prisma,
  options?: { bootstrapAdminEmail?: string },
): Promise<SeedWorkspaceResult> {
  let created = false;

  const workspace = await client.$transaction(async (tx) => {
    let ws = await tx.workspace.findUnique({
      where: { slug: INITIAL_WORKSPACE_SLUG },
    });

    if (!ws) {
      ws = await tx.workspace.create({
        data: {
          name: INITIAL_WORKSPACE_NAME,
          slug: INITIAL_WORKSPACE_SLUG,
          description: 'Initial BITone coordination workspace',
          status: 'active',
        },
      });
      created = true;
    }

    await tx.workspaceSettings.upsert({
      where: { workspaceId: ws.id },
      create: {
        workspaceId: ws.id,
        timezone: 'UTC',
        defaultMemberRoleKey: 'workspace_member',
        allowMemberInvites: false,
      },
      update: {},
    });

    return ws;
  });

  let ownerAssigned = false;
  const email = options?.bootstrapAdminEmail?.trim().toLowerCase();
  const ownerUser = email
    ? await client.user.findUnique({ where: { email } })
    : await client.user.findFirst({
        where: {
          roleAssignments: {
            some: {
              revokedAt: null,
              role: { key: 'platform_admin', scopeType: 'platform' },
            },
          },
        },
      });

  const ownerRole = await client.role.findFirst({
    where: {
      key: 'workspace_owner',
      scopeType: 'workspace',
      scopeId: null,
      isActive: true,
    },
  });

  if (ownerUser && ownerRole) {
    await client.$transaction(async (tx) => {
      await tx.workspaceMembership.upsert({
        where: {
          workspaceId_userId: {
            workspaceId: workspace.id,
            userId: ownerUser.id,
          },
        },
        create: {
          workspaceId: workspace.id,
          userId: ownerUser.id,
          status: 'active',
        },
        update: {
          status: 'active',
          deactivatedAt: null,
        },
      });

      const existingAssignment = await tx.userRoleAssignment.findFirst({
        where: {
          userId: ownerUser.id,
          roleId: ownerRole.id,
          scopeType: 'workspace',
          scopeId: workspace.id,
          revokedAt: null,
        },
      });

      if (!existingAssignment) {
        await tx.userRoleAssignment.create({
          data: {
            userId: ownerUser.id,
            roleId: ownerRole.id,
            scopeType: 'workspace',
            scopeId: workspace.id,
            assignedByUserId: ownerUser.id,
          },
        });
        ownerAssigned = true;
      }
    });
  }

  return {
    workspaceId: workspace.id,
    created,
    ownerAssigned,
  };
}

async function runCli(): Promise<void> {
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
  const bootstrapAdminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
  const bootstrapAdminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  await seedRbac(prisma, { bootstrapAdminEmail, bootstrapAdminPassword });
  const result = await seedInitialWorkspace(prisma, { bootstrapAdminEmail });
  console.log(
    `Workspace seed complete: PS Core (${result.workspaceId}), created=${result.created}, ownerAssigned=${result.ownerAssigned}`,
  );
  await prisma.$disconnect();
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  runCli().catch(async (err: unknown) => {
    console.error('Workspace seed failed:', err);
    await prisma.$disconnect();
    process.exit(1);
  });
}
