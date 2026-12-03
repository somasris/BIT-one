import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { resetEnvCache } from '../../config/env.js';
import { connectDatabase, disconnectDatabase, prisma } from '../../lib/prisma.js';
import { seedRbac } from './rbac.seed.js';

function loadApiEnvIfMissing(): void {
  if (!process.env.DATABASE_URL) {
    const envPath = resolve(process.cwd(), '.env');
    if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
      process.loadEnvFile(envPath);
    }
  }
  resetEnvCache();
}

async function registerUser(
  app: ReturnType<typeof createApp>,
  email: string,
  displayName: string,
): Promise<{ userId: string; accessToken: string }> {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .set('X-Client-Platform', 'mobile')
    .send({
      email,
      displayName,
      password: 'Password123!',
    });
  expect(res.status).toBe(201);
  return {
    userId: res.body.data.user.id as string,
    accessToken: res.body.data.tokens.accessToken as string,
  };
}

describe('@bitone/api rbac module integration (PostgreSQL)', () => {
  const app = createApp();

  beforeAll(async () => {
    loadApiEnvIfMissing();
    await connectDatabase();
  });

  beforeEach(async () => {
    await prisma.authorizationAuditLog.deleteMany();
    await prisma.userRoleAssignment.deleteMany();
    await prisma.rolePermission.deleteMany();
    await prisma.role.deleteMany();
    await prisma.permission.deleteMany();
    await prisma.passwordResetToken.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.authorizationAuditLog.deleteMany();
    await prisma.userRoleAssignment.deleteMany();
    await prisma.rolePermission.deleteMany();
    await prisma.role.deleteMany();
    await prisma.permission.deleteMany();
    await prisma.passwordResetToken.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();
    await disconnectDatabase();
  });

  it('rejects unauthenticated requests with 401 UNAUTHORIZED', async () => {
    const [permRes, roleRes, meRes] = await Promise.all([
      request(app).get('/api/v1/permissions'),
      request(app).get('/api/v1/roles'),
      request(app).get('/api/v1/authz/me'),
    ]);

    expect(permRes.status).toBe(401);
    expect(roleRes.status).toBe(401);
    expect(meRes.status).toBe(401);
  });

  it('enforces deny-by-default for authenticated users without roles and logs denial', async () => {
    await seedRbac(prisma);
    const user = await registerUser(app, 'member@bitone.dev', 'Regular User');

    const meRes = await request(app)
      .get('/api/v1/authz/me')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.permissions).toEqual([]);

    const rolesRes = await request(app)
      .get('/api/v1/roles')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(rolesRes.status).toBe(403);
    expect(rolesRes.body.code).toBe('FORBIDDEN');

    const auditLogs = await prisma.authorizationAuditLog.findMany({
      where: { actorUserId: user.userId, outcome: 'denied' },
    });
    expect(auditLogs.length).toBe(1);
    expect(auditLogs[0]?.action).toBe('permission.denied');
  });

  it('supports seeded platform_admin listing permissions, roles, and custom role CRUD', async () => {
    const admin = await registerUser(app, 'admin@bitone.dev', 'Platform Admin');
    const seedRes = await seedRbac(prisma, { bootstrapAdminEmail: 'admin@bitone.dev' });
    expect(seedRes.bootstrapAdminAssigned).toBe(true);

    const permRes = await request(app)
      .get('/api/v1/permissions')
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(permRes.status).toBe(200);
    expect(permRes.body.data.permissions.length).toBeGreaterThanOrEqual(10);

    const rolesRes = await request(app)
      .get('/api/v1/roles')
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(rolesRes.status).toBe(200);
    expect(rolesRes.body.data.roles.some((r: { key: string }) => r.key === 'platform_admin')).toBe(
      true,
    );

    // Create custom role
    const createRes = await request(app)
      .post('/api/v1/roles')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        key: 'auditor',
        name: 'Security Auditor',
        description: 'Read-only access to roles and audit logs',
        scopeType: 'platform',
        permissionKeys: ['role:read', 'audit:read'],
      });
    expect(createRes.status).toBe(201);
    const customRoleId = createRes.body.data.role.id as string;
    expect(createRes.body.data.role.permissions).toHaveLength(2);

    // Update custom role
    const patchRes = await request(app)
      .patch(`/api/v1/roles/${customRoleId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ name: 'Platform Auditor' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.role.name).toBe('Platform Auditor');

    // Update custom role permissions (with explicit deny)
    const putPermsRes = await request(app)
      .put(`/api/v1/roles/${customRoleId}/permissions`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        permissions: [
          { key: 'role:read', effect: 'allow' },
          { key: 'audit:read', effect: 'allow' },
          { key: 'role:delete', effect: 'deny' },
        ],
      });
    expect(putPermsRes.status).toBe(200);
    expect(putPermsRes.body.data.role.permissions).toHaveLength(3);

    // System role cannot be modified or deleted
    const platformAdminRole = rolesRes.body.data.roles.find(
      (r: { key: string }) => r.key === 'platform_admin',
    );
    const sysPatchRes = await request(app)
      .patch(`/api/v1/roles/${platformAdminRole.id}`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ name: 'Hacked' });
    expect(sysPatchRes.status).toBe(403);

    const sysDelRes = await request(app)
      .delete(`/api/v1/roles/${platformAdminRole.id}`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(sysDelRes.status).toBe(403);

    // Delete custom role
    const delRes = await request(app)
      .delete(`/api/v1/roles/${customRoleId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(delRes.status).toBe(200);

    // Audit logs recorded
    const auditRes = await request(app)
      .get('/api/v1/authz/audit-logs')
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.length).toBeGreaterThanOrEqual(4);
  });

  it('assigns and revokes user roles and protects the last platform_admin', async () => {
    const admin = await registerUser(app, 'admin@bitone.dev', 'Platform Admin');
    const target = await registerUser(app, 'target@bitone.dev', 'Target User');
    await seedRbac(prisma, { bootstrapAdminEmail: 'admin@bitone.dev' });

    const createRoleRes = await request(app)
      .post('/api/v1/roles')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        key: 'role_viewer',
        name: 'Role Viewer',
        scopeType: 'platform',
        permissionKeys: ['role:read'],
      });
    const roleId = createRoleRes.body.data.role.id as string;

    // Assign role to target user
    const assignRes = await request(app)
      .post(`/api/v1/users/${target.userId}/roles`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ roleId, scopeType: 'platform' });
    expect(assignRes.status).toBe(201);
    const assignmentId = assignRes.body.data.assignment.id as string;

    // Duplicate assignment rejected with 409
    const dupRes = await request(app)
      .post(`/api/v1/users/${target.userId}/roles`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ roleId, scopeType: 'platform' });
    expect(dupRes.status).toBe(409);

    // Target user now has role:read
    const targetMeRes = await request(app)
      .get('/api/v1/authz/me')
      .set('Authorization', `Bearer ${target.accessToken}`);
    expect(targetMeRes.status).toBe(200);
    expect(targetMeRes.body.data.permissions).toEqual(['role:read']);

    // Revoke role
    const revokeRes = await request(app)
      .delete(`/api/v1/users/${target.userId}/roles/${assignmentId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(revokeRes.status).toBe(200);

    // Target user loses role:read
    const afterRevokeRes = await request(app)
      .get('/api/v1/authz/me')
      .set('Authorization', `Bearer ${target.accessToken}`);
    expect(afterRevokeRes.body.data.permissions).toEqual([]);

    // Cannot revoke last platform_admin
    const adminRolesRes = await request(app)
      .get(`/api/v1/users/${admin.userId}/roles`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    const adminAssignmentId = adminRolesRes.body.data.assignments[0].id as string;

    const revokeLastAdminRes = await request(app)
      .delete(`/api/v1/users/${admin.userId}/roles/${adminAssignmentId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(revokeLastAdminRes.status).toBe(409);
  });

  it('prevents privilege escalation when creating roles, setting permissions, or assigning roles', async () => {
    const admin = await registerUser(app, 'admin@bitone.dev', 'Platform Admin');
    const manager = await registerUser(app, 'manager@bitone.dev', 'Delegated Manager');
    const victim = await registerUser(app, 'victim@bitone.dev', 'Victim');
    await seedRbac(prisma, { bootstrapAdminEmail: 'admin@bitone.dev' });

    // Create a limited manager role without admin:access or role:delete
    const mgrRoleRes = await request(app)
      .post('/api/v1/roles')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        key: 'role_manager',
        name: 'Role Manager',
        scopeType: 'platform',
        permissionKeys: ['role:read', 'role:create', 'role:assign', 'permission:assign'],
      });
    const mgrRoleId = mgrRoleRes.body.data.role.id as string;

    await request(app)
      .post(`/api/v1/users/${manager.userId}/roles`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ roleId: mgrRoleId, scopeType: 'platform' });

    // 1. Manager cannot create a role with admin:access
    const escalateCreateRes = await request(app)
      .post('/api/v1/roles')
      .set('Authorization', `Bearer ${manager.accessToken}`)
      .send({
        key: 'sneaky_admin',
        name: 'Sneaky Admin',
        scopeType: 'platform',
        permissionKeys: ['admin:access'],
      });
    expect(escalateCreateRes.status).toBe(403);

    // 2. Manager can create a role with permissions they hold, then cannot escalate its permissions
    const validCreateRes = await request(app)
      .post('/api/v1/roles')
      .set('Authorization', `Bearer ${manager.accessToken}`)
      .send({
        key: 'sub_reader',
        name: 'Sub Reader',
        scopeType: 'platform',
        permissionKeys: ['role:read'],
      });
    expect(validCreateRes.status).toBe(201);
    const subRoleId = validCreateRes.body.data.role.id as string;

    const escalatePutRes = await request(app)
      .put(`/api/v1/roles/${subRoleId}/permissions`)
      .set('Authorization', `Bearer ${manager.accessToken}`)
      .send({ permissions: [{ key: 'role:delete', effect: 'allow' }] });
    expect(escalatePutRes.status).toBe(403);

    // 3. Manager cannot assign platform_admin to anyone
    const rolesRes = await request(app)
      .get('/api/v1/roles')
      .set('Authorization', `Bearer ${admin.accessToken}`);
    const platformAdminRole = rolesRes.body.data.roles.find(
      (r: { key: string }) => r.key === 'platform_admin',
    );

    const escalateAssignRes = await request(app)
      .post(`/api/v1/users/${victim.userId}/roles`)
      .set('Authorization', `Bearer ${manager.accessToken}`)
      .send({ roleId: platformAdminRole.id, scopeType: 'platform' });
    expect(escalateAssignRes.status).toBe(403);
  });

  it('enforces scope isolation between distinct workspace scope IDs', async () => {
    const admin = await registerUser(app, 'admin@bitone.dev', 'Platform Admin');
    const member = await registerUser(app, 'scoped@bitone.dev', 'Scoped Member');
    await seedRbac(prisma, { bootstrapAdminEmail: 'admin@bitone.dev' });

    const wsA = '11111111-1111-4111-8111-111111111111';
    const wsB = '22222222-2222-4222-8222-222222222222';

    const rolesRes = await request(app)
      .get('/api/v1/roles')
      .set('Authorization', `Bearer ${admin.accessToken}`);
    const wsMemberRole = rolesRes.body.data.roles.find(
      (r: { key: string }) => r.key === 'workspace_member',
    );

    const assignRes = await request(app)
      .post(`/api/v1/users/${member.userId}/roles`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        roleId: wsMemberRole.id,
        scopeType: 'workspace',
        scopeId: wsA,
      });
    expect(assignRes.status).toBe(201);

    const wsARes = await request(app)
      .get(`/api/v1/authz/me?scopeType=workspace&scopeId=${wsA}`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(wsARes.status).toBe(200);
    expect(wsARes.body.data.permissions).toContain('project:read');

    const wsBRes = await request(app)
      .get(`/api/v1/authz/me?scopeType=workspace&scopeId=${wsB}`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(wsBRes.status).toBe(200);
    expect(wsBRes.body.data.permissions).toEqual([]);
  });
});
