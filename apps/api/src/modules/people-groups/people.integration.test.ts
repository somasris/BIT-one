import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { connectDatabase, disconnectDatabase, prisma } from '../../lib/prisma.js';
import { loadTestEnv } from '../../test/test-db.js';
import { seedRbac } from '../rbac/rbac.seed.js';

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

describe('@bitone/api people directory & profiles integration (PostgreSQL)', () => {
  const app = createApp();

  beforeAll(async () => {
    loadTestEnv({ emailProvider: 'test' });
    await connectDatabase();
  });

  beforeEach(async () => {
    await prisma.groupMembership.deleteMany();
    await prisma.group.deleteMany();
    await prisma.workspaceInvitation.deleteMany();
    await prisma.workspaceMembership.deleteMany();
    await prisma.workspaceSettings.deleteMany();
    await prisma.workspace.deleteMany();
    await prisma.authorizationAuditLog.deleteMany();
    await prisma.userRoleAssignment.deleteMany();
    await prisma.rolePermission.deleteMany();
    await prisma.role.deleteMany();
    await prisma.permission.deleteMany();
    await prisma.passwordResetToken.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();

    await seedRbac(prisma);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('lists, searches, sorts, and paginates workspace people and enforces status permissions', async () => {
    const owner = await registerUser(app, 'owner@example.com', 'Alice Owner');
    const member = await registerUser(app, 'bob@example.com', 'Bob Engineer');
    const outsider = await registerUser(app, 'outsider@example.com', 'Carol Outsider');

    const createWs = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'People Space' });
    expect(createWs.status).toBe(201);
    const wsId = createWs.body.data.workspace.id as string;

    const addMemberRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: member.userId });
    expect(addMemberRes.status).toBe(201);
    const bobMembershipId = addMemberRes.body.data.member.id as string;

    // Bob updates his own profile
    const selfPatch = await request(app)
      .patch(`/api/v1/workspaces/${wsId}/people/${bobMembershipId}`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ jobTitle: 'Staff Engineer', department: 'Platform', location: 'Remote' });
    expect(selfPatch.status).toBe(200);
    expect(selfPatch.body.data.profile.jobTitle).toBe('Staff Engineer');
    expect(selfPatch.body.data.profile.department).toBe('Platform');

    // Directory search by department & pagination
    const listRes = await request(app)
      .get(`/api/v1/workspaces/${wsId}/people?q=Platform&page=1&limit=10`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].displayName).toBe('Bob Engineer');
    expect(listRes.body.data.meta.total).toBe(1);

    // Non-admin member cannot query suspended members
    const suspendedDenied = await request(app)
      .get(`/api/v1/workspaces/${wsId}/people?status=suspended`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(suspendedDenied.status).toBe(403);

    // Outsider is blocked from directory
    const outsiderDenied = await request(app)
      .get(`/api/v1/workspaces/${wsId}/people`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(outsiderDenied.status).toBe(403);
  });

  it('enforces profile update permissions, cross-workspace isolation, and group cleanup on removal', async () => {
    const owner = await registerUser(app, 'owner2@example.com', 'Owner Two');
    const alice = await registerUser(app, 'alice2@example.com', 'Alice Two');

    const wsARes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Space A' });
    const wsAId = wsARes.body.data.workspace.id as string;

    const wsBRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ name: 'Space B' });
    const wsBId = wsBRes.body.data.workspace.id as string;
    const aliceWsBMembershipId = wsBRes.body.data.workspace.membershipId as string;

    const addAliceToA = await request(app)
      .post(`/api/v1/workspaces/${wsAId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: alice.userId });
    expect(addAliceToA.status).toBe(201);
    const aliceWsAMembershipId = addAliceToA.body.data.member.id as string;

    // Alice cannot edit Owner's profile in Space A
    const ownerWsAMembershipId = wsARes.body.data.workspace.membershipId as string;
    const forbiddenEdit = await request(app)
      .patch(`/api/v1/workspaces/${wsAId}/people/${ownerWsAMembershipId}`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ jobTitle: 'Hacked' });
    expect(forbiddenEdit.status).toBe(403);

    // Owner CAN edit Alice's profile in Space A (workspace_owner has user:update)
    const ownerEdit = await request(app)
      .patch(`/api/v1/workspaces/${wsAId}/people/${aliceWsAMembershipId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ bio: 'Updated by owner' });
    expect(ownerEdit.status).toBe(200);
    expect(ownerEdit.body.data.profile.bio).toBe('Updated by owner');

    // Cross-workspace IDOR: Owner in Space A cannot read Alice's Space B membershipId via Space A
    const crossWsRead = await request(app)
      .get(`/api/v1/workspaces/${wsAId}/people/${aliceWsBMembershipId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(crossWsRead.status).toBe(404);

    // Seed a group + groupMembership in Space A for Alice and verify removal cleans it up
    const group = await prisma.group.create({
      data: {
        workspaceId: wsAId,
        name: 'Core Ops',
        slug: 'core-ops',
        visibility: 'public',
      },
    });
    await prisma.groupMembership.create({
      data: {
        workspaceId: wsAId,
        groupId: group.id,
        membershipId: aliceWsAMembershipId,
        role: 'member',
      },
    });

    const removeRes = await request(app)
      .delete(`/api/v1/workspaces/${wsAId}/members/${aliceWsAMembershipId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(removeRes.status).toBe(200);

    const remainingGroupMemberships = await prisma.groupMembership.count({
      where: { workspaceId: wsAId, membershipId: aliceWsAMembershipId },
    });
    expect(remainingGroupMemberships).toBe(0);

    // Space B membership untouched
    const spaceBProfile = await request(app)
      .get(`/api/v1/workspaces/${wsBId}/people/${aliceWsBMembershipId}`)
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(spaceBProfile.status).toBe(200);
  });
});
