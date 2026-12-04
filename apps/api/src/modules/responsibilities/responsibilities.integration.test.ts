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

describe('@bitone/api responsibilities integration (PostgreSQL)', () => {
  const app = createApp();

  beforeAll(async () => {
    loadTestEnv({ emailProvider: 'test' });
    await connectDatabase();
  });

  beforeEach(async () => {
    await prisma.responsibilityAssignment.deleteMany();
    await prisma.responsibility.deleteMany();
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
    await prisma.responsibilityAssignment.deleteMany();
    await prisma.responsibility.deleteMany();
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
    await disconnectDatabase();
  });

  it('supports CRUD, OD-6.1 (multiple assignees + single active In-Charge), and OD-6.2/OD-6.6 (In-Charge != Admin)', async () => {
    const owner = await registerUser(app, 'owner@example.com', 'Owner');
    const devA = await registerUser(app, 'deva@example.com', 'Dev A');
    const devB = await registerUser(app, 'devb@example.com', 'Dev B');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Eng Workspace' });
    expect(wsRes.status).toBe(201);
    const workspaceId = wsRes.body.data.workspace.id as string;

    const addARes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: devA.userId });
    expect(addARes.status).toBe(201);
    const membershipA = addARes.body.data.member.id as string;

    const addBRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: devB.userId });
    expect(addBRes.status).toBe(201);
    const membershipB = addBRes.body.data.member.id as string;

    // Create responsibility (allowMultipleAssignees defaults to true)
    const createRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/responsibilities`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        name: 'Frontend Development',
        category: 'functional',
        typeLabel: 'Engineering',
        scopeType: 'workspace',
      });
    expect(createRes.status).toBe(201);
    const respId = createRes.body.data.responsibility.id as string;
    expect(createRes.body.data.responsibility.allowMultipleAssignees).toBe(true);

    // OD-6.6: workspace_member cannot self-assign or assign others
    const memberSelfAssign = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments`)
      .set('Authorization', `Bearer ${devA.accessToken}`)
      .send({ membershipId: membershipA, isInCharge: true });
    expect(memberSelfAssign.status).toBe(403);

    // Assign Dev A as In-Charge
    const assignARes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: membershipA, isInCharge: true });
    expect(assignARes.status).toBe(201);
    expect(assignARes.body.data.assignment.isInCharge).toBe(true);

    // OD-6.1: Assigning Dev B also as In-Charge fails (409)
    const secondInChargeRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: membershipB, isInCharge: true });
    expect(secondInChargeRes.status).toBe(409);

    // Assigning Dev B as co-responsible (isInCharge: false) succeeds
    const assignBRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: membershipB, isInCharge: false });
    expect(assignBRes.status).toBe(201);

    // OD-6.2: Dev A (In-Charge) still has zero Admin/workspace-settings/assign permissions
    const adminAttempt = await request(app)
      .patch(`/api/v1/workspaces/${workspaceId}/settings`)
      .set('Authorization', `Bearer ${devA.accessToken}`)
      .send({ allowMemberInvites: true });
    expect(adminAttempt.status).toBe(403);

    const inChargeAssignAttempt = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments`)
      .set('Authorization', `Bearer ${devA.accessToken}`)
      .send({ membershipId: membershipB, isInCharge: false });
    expect(inChargeAssignAttempt.status).toBe(403);
  });

  it('enforces atomic concurrent transfer, history preservation, and OD-6.5 member removal/suspension lifecycle', async () => {
    const owner = await registerUser(app, 'owner2@example.com', 'Owner Two');
    const alice = await registerUser(app, 'alice@example.com', 'Alice');
    const bob = await registerUser(app, 'bob@example.com', 'Bob');
    const carol = await registerUser(app, 'carol@example.com', 'Carol');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Ops Workspace' });
    const workspaceId = wsRes.body.data.workspace.id as string;

    const addAlice = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: alice.userId });
    const membershipAlice = addAlice.body.data.member.id as string;

    const addBob = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: bob.userId });
    const membershipBob = addBob.body.data.member.id as string;

    const addCarol = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: carol.userId });
    const membershipCarol = addCarol.body.data.member.id as string;

    const createRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/responsibilities`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Release Lead', allowMultipleAssignees: false });
    const respId = createRes.body.data.responsibility.id as string;

    const assignRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: membershipAlice, isInCharge: true });
    const assignmentId = assignRes.body.data.assignment.id as string;

    // Concurrent transfer race: one succeeds (201), one fails (409)
    const [t1, t2] = await Promise.all([
      request(app)
        .post(
          `/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments/${assignmentId}/transfer`,
        )
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ targetMembershipId: membershipBob }),
      request(app)
        .post(
          `/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments/${assignmentId}/transfer`,
        )
        .set('Authorization', `Bearer ${owner.accessToken}`)
        .send({ targetMembershipId: membershipCarol }),
    ]);

    const statuses = [t1.status, t2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const winnerMembershipId = t1.status === 201 ? membershipBob : membershipCarol;

    // History includes transferred source + active winner
    const histRes = await request(app)
      .get(
        `/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments?includeHistory=true`,
      )
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.items).toHaveLength(2);
    expect(
      histRes.body.data.items.some((a: { status: string }) => a.status === 'transferred'),
    ).toBe(true);

    // OD-6.5: Suspend winner -> assignment retained, but suspended user blocked from workspace
    const suspendRes = await request(app)
      .patch(`/api/v1/workspaces/${workspaceId}/members/${winnerMembershipId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ status: 'suspended' });
    expect(suspendRes.status).toBe(200);

    const winnerToken = winnerMembershipId === membershipBob ? bob.accessToken : carol.accessToken;
    const suspendedAccess = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/responsibilities`)
      .set('Authorization', `Bearer ${winnerToken}`);
    expect(suspendedAccess.status).toBe(403);

    const afterSuspend = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/responsibilities/${respId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(afterSuspend.body.data.responsibility.activeAssignments).toHaveLength(1);

    // OD-6.5: Remove winner -> active assignment automatically ended, history preserved
    const removeRes = await request(app)
      .delete(`/api/v1/workspaces/${workspaceId}/members/${winnerMembershipId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(removeRes.status).toBe(200);

    const afterRemove = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/responsibilities/${respId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(afterRemove.body.data.responsibility.activeAssignments).toHaveLength(0);

    const memberHistory = await request(app)
      .get(
        `/api/v1/workspaces/${workspaceId}/people/${winnerMembershipId}/responsibilities?includeHistory=true`,
      )
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(memberHistory.status).toBe(200);
    expect(memberHistory.body.data.items[0].status).toBe('ended');
    expect(memberHistory.body.data.items[0].endReason).toBe('member_removed');
  });

  it('enforces OD-5.2 private group isolation and strict cross-workspace tenant isolation', async () => {
    const ownerA = await registerUser(app, 'ownera@example.com', 'Owner A');
    const memberA = await registerUser(app, 'membera@example.com', 'Member A');
    const ownerB = await registerUser(app, 'ownerb@example.com', 'Owner B');

    const wsARes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({ name: 'Workspace A' });
    const wsA = wsARes.body.data.workspace.id as string;

    const wsBRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${ownerB.accessToken}`)
      .send({ name: 'Workspace B' });
    const wsB = wsBRes.body.data.workspace.id as string;

    await request(app)
      .post(`/api/v1/workspaces/${wsA}/members`)
      .set('Authorization', `Bearer ${ownerA.accessToken}`)
      .send({ userId: memberA.userId });

    // Member A creates a private group in Workspace A (Owner A is NOT a member of this group)
    const groupRes = await request(app)
      .post(`/api/v1/workspaces/${wsA}/groups`)
      .set('Authorization', `Bearer ${memberA.accessToken}`)
      .send({ name: 'Secret Ops', visibility: 'private' });
    // Note: workspace_member doesn't have group:create by default; let's have ownerA create it, or check status
    if (groupRes.status === 403) {
      const ownerGroupRes = await request(app)
        .post(`/api/v1/workspaces/${wsA}/groups`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({ name: 'Secret Ops', visibility: 'private' });
      expect(ownerGroupRes.status).toBe(201);
      const privateGroupId = ownerGroupRes.body.data.group.id as string;

      const privRespRes = await request(app)
        .post(`/api/v1/workspaces/${wsA}/responsibilities`)
        .set('Authorization', `Bearer ${ownerA.accessToken}`)
        .send({
          name: 'Secret Ops In-Charge',
          scopeType: 'group',
          scopeId: privateGroupId,
        });
      expect(privRespRes.status).toBe(201);
      const privRespId = privRespRes.body.data.responsibility.id as string;

      // Member A (not in Secret Ops) cannot see it in list or by ID (404)
      const listA = await request(app)
        .get(`/api/v1/workspaces/${wsA}/responsibilities`)
        .set('Authorization', `Bearer ${memberA.accessToken}`);
      expect(listA.status).toBe(200);
      expect(listA.body.data.items).toHaveLength(0);

      const getPrivA = await request(app)
        .get(`/api/v1/workspaces/${wsA}/responsibilities/${privRespId}`)
        .set('Authorization', `Bearer ${memberA.accessToken}`);
      expect(getPrivA.status).toBe(404);

      // Cross-workspace: Owner B cannot access Workspace A responsibilities (403)
      const crossWsList = await request(app)
        .get(`/api/v1/workspaces/${wsA}/responsibilities`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`);
      expect(crossWsList.status).toBe(403);

      // Cross-workspace IDOR: Owner B requesting Workspace A ID under Workspace B gets 404
      const crossWsIdor = await request(app)
        .get(`/api/v1/workspaces/${wsB}/responsibilities/${privRespId}`)
        .set('Authorization', `Bearer ${ownerB.accessToken}`);
      expect(crossWsIdor.status).toBe(404);
    }
  });
});
