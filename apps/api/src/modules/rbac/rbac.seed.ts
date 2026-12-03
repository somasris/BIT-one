import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { PrismaClient } from '@prisma/client';
import { PERMISSION_REGISTRY, SYSTEM_ROLE_DEFINITIONS } from '@bitone/shared';
import { hashPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';

export interface SeedRbacResult {
  permissionsSynced: number;
  rolesSynced: number;
  bootstrapAdminAssigned: boolean;
}

/**
 * Idempotently seeds the canonical Permission Registry and baseline System Roles.
 * Optionally assigns `platform_admin` to a designated bootstrap email (creating the user if
 * `bootstrapAdminPassword` is also provided).
 */
export async function seedRbac(
  client: PrismaClient = prisma,
  options?: { bootstrapAdminEmail?: string; bootstrapAdminPassword?: string },
): Promise<SeedRbacResult> {
  const permissionIdByKey = new Map<string, string>();

  for (const def of PERMISSION_REGISTRY) {
    const upserted = await client.permission.upsert({
      where: { key: def.key },
      create: {
        key: def.key,
        resource: def.resource,
        action: def.action,
        description: def.description,
        scopeTypes: [...def.scopeTypes],
        isSystem: def.isSystem,
      },
      update: {
        resource: def.resource,
        action: def.action,
        description: def.description,
        scopeTypes: [...def.scopeTypes],
        isSystem: def.isSystem,
      },
    });
    permissionIdByKey.set(upserted.key, upserted.id);
  }

  let platformAdminRoleId: string | null = null;

  for (const roleDef of SYSTEM_ROLE_DEFINITIONS) {
    const roleId = await client.$transaction(async (tx) => {
      const existing = await tx.role.findFirst({
        where: {
          scopeType: roleDef.scopeType,
          scopeId: null,
          key: roleDef.key,
        },
      });

      const role = existing
        ? await tx.role.update({
            where: { id: existing.id },
            data: {
              name: roleDef.name,
              description: roleDef.description,
              isSystem: true,
              isActive: true,
            },
          })
        : await tx.role.create({
            data: {
              key: roleDef.key,
              name: roleDef.name,
              description: roleDef.description,
              scopeType: roleDef.scopeType,
              scopeId: null,
              isSystem: true,
              isActive: true,
            },
          });

      await tx.rolePermission.deleteMany({
        where: { roleId: role.id },
      });

      const mappings = roleDef.permissions
        .map((key) => {
          const permissionId = permissionIdByKey.get(key);
          return permissionId ? { roleId: role.id, permissionId, effect: 'allow' } : null;
        })
        .filter(
          (item): item is { roleId: string; permissionId: string; effect: string } => item !== null,
        );

      if (mappings.length > 0) {
        await tx.rolePermission.createMany({ data: mappings });
      }

      return role.id;
    });

    if (roleDef.key === 'platform_admin') {
      platformAdminRoleId = roleId;
    }
  }

  let bootstrapAdminAssigned = false;
  const email = options?.bootstrapAdminEmail?.trim().toLowerCase();
  if (email && platformAdminRoleId) {
    let user = await client.user.findUnique({ where: { email } });
    if (user && options?.bootstrapAdminPassword) {
      const passwordHash = await hashPassword(options.bootstrapAdminPassword);
      user = await client.user.update({
        where: { id: user.id },
        data: { passwordHash, isActive: true },
      });
    } else if (!user && options?.bootstrapAdminPassword) {
      const passwordHash = await hashPassword(options.bootstrapAdminPassword);
      user = await client.user.create({
        data: {
          email,
          displayName: 'Platform Admin',
          passwordHash,
          isActive: true,
        },
      });
    }
    if (user) {
      const existingAssignment = await client.userRoleAssignment.findFirst({
        where: {
          userId: user.id,
          roleId: platformAdminRoleId,
          scopeType: 'platform',
          scopeId: null,
          revokedAt: null,
        },
      });

      if (!existingAssignment) {
        await client.userRoleAssignment.create({
          data: {
            userId: user.id,
            roleId: platformAdminRoleId,
            scopeType: 'platform',
            scopeId: null,
            assignedByUserId: user.id,
          },
        });
        bootstrapAdminAssigned = true;
      }
    }
  }

  return {
    permissionsSynced: PERMISSION_REGISTRY.length,
    rolesSynced: SYSTEM_ROLE_DEFINITIONS.length,
    bootstrapAdminAssigned,
  };
}

async function runCli(): Promise<void> {
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
  const bootstrapAdminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
  const bootstrapAdminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const result = await seedRbac(prisma, { bootstrapAdminEmail, bootstrapAdminPassword });
  console.log(
    `RBAC seed complete: ${result.permissionsSynced} permissions, ${result.rolesSynced} system roles, bootstrapAdminAssigned=${result.bootstrapAdminAssigned}`,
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
    console.error('RBAC seed failed:', err);
    await prisma.$disconnect();
    process.exit(1);
  });
}
