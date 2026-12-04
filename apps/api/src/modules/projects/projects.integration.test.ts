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

describe('@bitone/api projects & project-responsibilities integration (PostgreSQL)', () => {
  const app = createApp();

  beforeAll(async () => {
    loadTestEnv({ emailProvider: 'test' });
    await connectDatabase();
  });

  const cleanupDb = async () => {
    await prisma.responsibilityAssignment.deleteMany();
    await prisma.responsibility.deleteMany();
    await prisma.projectMembership.deleteMany();
    await prisma.project.deleteMany();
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
  };

  beforeEach(async () => {
    await cleanupDb();
    await seedRbac(prisma);
  });

  afterAll(async () => {
    await cleanupDb();
    await disconnectDatabase();
  });

  it('supports project lifecycle (planned/completed/archivedAt/restore), completedAt consistency, and read-only archival (OD-7.2)', async () => {
    const owner = await registerUser(app, 'proj-owner@example.com', 'Proj Owner');
    const member = await registerUser(app, 'proj-member@example.com', 'Proj Member');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Alpha Workspace' });
    expect(wsRes.status).toBe(201);
    const workspaceId = wsRes.body.data.workspace.id as string;

    const addWsMember = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: member.userId });
    expect(addWsMember.status).toBe(201);
    const memberMembershipId = addWsMember.body.data.member.id as string;

    // Create planned project
    const createRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        name: 'Core Launch',
        status: 'planned',
        visibility: 'public',
        startDate: '2026-12-01',
        targetDate: '2026-12-31',
      });
    expect(createRes.status).toBe(201);
    const project = createRes.body.data.project;
    expect(project.slug).toBe('core-launch');
    expect(project.status).toBe('planned');
    expect(project.isArchived).toBe(false);
    expect(project.completedAt).toBeNull();
    expect(project.myProjectRole).toBe('lead');

    // Add member as lead so we can verify lead cannot archive without project:delete
    const addProjLead = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${project.id}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: memberMembershipId, role: 'lead' });
    expect(addProjLead.status).toBe(201);

    // Lead without project:delete cannot archive (403)
    const leadArchiveRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${project.id}/archive`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(leadArchiveRes.status).toBe(403);

    // Transition to completed sets completedAt
    const completeRes = await request(app)
      .patch(`/api/v1/workspaces/${workspaceId}/projects/${project.id}`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ status: 'completed' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.project.status).toBe('completed');
    expect(completeRes.body.data.project.completedAt).toBeTruthy();

    // Archive preserves business status ('completed') and blocks edits (409)
    const archiveRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${project.id}/archive`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.data.project.isArchived).toBe(true);
    expect(archiveRes.body.data.project.status).toBe('completed');

    const editArchivedRes = await request(app)
      .patch(`/api/v1/workspaces/${workspaceId}/projects/${project.id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Renamed While Archived' });
    expect(editArchivedRes.status).toBe(409);

    // Restore preserves previous business status ('completed')
    const restoreRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${project.id}/restore`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.project.isArchived).toBe(false);
    expect(restoreRes.body.data.project.status).toBe('completed');

    // Transitioning away from completed clears completedAt
    const reopenRes = await request(app)
      .patch(`/api/v1/workspaces/${workspaceId}/projects/${project.id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ status: 'on_hold' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.data.project.status).toBe('on_hold');
    expect(reopenRes.body.data.project.completedAt).toBeNull();
  });

  it('enforces OD-7.1 private project 404 isolation and cross-workspace IDOR protection', async () => {
    const owner = await registerUser(app, 'iso-owner@example.com', 'Iso Owner');
    const admin = await registerUser(app, 'iso-admin@example.com', 'Iso Admin');
    const outsider = await registerUser(app, 'iso-outsider@example.com', 'Iso Outsider');

    const wsARes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Workspace A' });
    const wsAId = wsARes.body.data.workspace.id as string;

    const adminRole = await prisma.role.findFirstOrThrow({
      where: { key: 'workspace_admin', scopeType: 'workspace' },
    });

    const addAdmin = await request(app)
      .post(`/api/v1/workspaces/${wsAId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: admin.userId, roleId: adminRole.id });
    expect(addAdmin.status).toBe(201);
    const adminMembershipId = addAdmin.body.data.member.id as string;

    const wsBRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${outsider.accessToken}`)
      .send({ name: 'Workspace B' });
    expect(wsBRes.status).toBe(201);

    // Owner creates private project in Workspace A
    const privRes = await request(app)
      .post(`/api/v1/workspaces/${wsAId}/projects`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Secret Project', visibility: 'private' });
    expect(privRes.status).toBe(201);
    const privId = privRes.body.data.project.id as string;

    // Workspace Admin who is NOT a project member gets 404 on detail & members, and omission from list
    const adminGet = await request(app)
      .get(`/api/v1/workspaces/${wsAId}/projects/${privId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(adminGet.status).toBe(404);

    const adminList = await request(app)
      .get(`/api/v1/workspaces/${wsAId}/projects`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.items).toHaveLength(0);

    // Cross-workspace IDOR: outsider in Workspace B cannot access Workspace A (403) or add WS-B member to WS-A project (404)
    const crossWsGet = await request(app)
      .get(`/api/v1/workspaces/${wsAId}/projects/${privId}`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(crossWsGet.status).toBe(403);

    const outsiderMembershipId = wsBRes.body.data.workspace.membershipId as string;
    const crossWsAdd = await request(app)
      .post(`/api/v1/workspaces/${wsAId}/projects/${privId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: outsiderMembershipId, role: 'member' });
    expect(crossWsAdd.status).toBe(404);

    // Adding admin to private project grants access
    const addToPriv = await request(app)
      .post(`/api/v1/workspaces/${wsAId}/projects/${privId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: adminMembershipId, role: 'viewer' });
    expect(addToPriv.status).toBe(201);

    const adminGetAfter = await request(app)
      .get(`/api/v1/workspaces/${wsAId}/projects/${privId}`)
      .set('Authorization', `Bearer ${admin.accessToken}`);
    expect(adminGetAfter.status).toBe(200);
    expect(adminGetAfter.body.data.project.myProjectRole).toBe('viewer');
  });

  it('enforces OD-7.3/7.5 ownership transfer, owner & last-lead guards, removal history, and re-addition', async () => {
    const owner = await registerUser(app, 'own-1@example.com', 'Owner One');
    const member = await registerUser(app, 'own-2@example.com', 'Member Two');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Ownership WS' });
    const workspaceId = wsRes.body.data.workspace.id as string;
    const ownerMembershipId = wsRes.body.data.workspace.membershipId as string;

    const addWsMember = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: member.userId });
    expect(addWsMember.status).toBe(201);
    const memberMembershipId = addWsMember.body.data.member.id as string;

    const projRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Ownership Project' });
    const projectId = projRes.body.data.project.id as string;

    // Owner cannot leave or be demoted while owner
    const ownerLeaveRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/leave`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerLeaveRes.status).toBe(409);

    const ownerDemoteRes = await request(app)
      .patch(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members/${ownerMembershipId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ role: 'member' });
    expect(ownerDemoteRes.status).toBe(409);

    // Add member as 'member', then transfer ownership -> atomically promotes to 'lead'
    const addMemberRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: memberMembershipId, role: 'member' });
    expect(addMemberRes.status).toBe(201);

    const transferRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/transfer-ownership`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ ownerMembershipId: memberMembershipId });
    expect(transferRes.status).toBe(200);
    expect(transferRes.body.data.project.owner.membershipId).toBe(memberMembershipId);
    expect(transferRes.body.data.project.leadCount).toBe(2);

    // New owner (workspace_member without workspace project:manage_members) can manage members as project lead
    const removeOldOwner = await request(app)
      .delete(
        `/api/v1/workspaces/${workspaceId}/projects/${projectId}/members/${ownerMembershipId}`,
      )
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(removeOldOwner.status).toBe(200);

    // Removed history is preserved and member can be re-added via a new record
    const historyRes = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members?status=removed`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.items).toHaveLength(1);
    expect(historyRes.body.data.items[0].membershipId).toBe(ownerMembershipId);

    const reAddRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ membershipId: ownerMembershipId, role: 'member' });
    expect(reAddRes.status).toBe(201);
  });

  it('integrates project-scoped responsibilities (OD-7.6) and workspace removal cleanup (OD-7.5)', async () => {
    const owner = await registerUser(app, 'resp-owner@example.com', 'Resp Owner');
    const member = await registerUser(app, 'resp-member@example.com', 'Resp Member');
    const outsider = await registerUser(app, 'resp-outsider@example.com', 'Resp Outsider');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Resp Project WS' });
    const workspaceId = wsRes.body.data.workspace.id as string;

    const adminRole = await prisma.role.findFirstOrThrow({
      where: { key: 'workspace_admin', scopeType: 'workspace' },
    });

    const addMember = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: member.userId });
    expect(addMember.status).toBe(201);
    const memberMembershipId = addMember.body.data.member.id as string;

    const addOutsider = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: outsider.userId, roleId: adminRole.id });
    expect(addOutsider.status).toBe(201);
    const outsiderMembershipId = addOutsider.body.data.member.id as string;

    // Create private project with owner + member (outsider is workspace_admin but NOT project member)
    const projRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Private Delivery', visibility: 'private' });
    const projectId = projRes.body.data.project.id as string;

    await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: memberMembershipId, role: 'member' });

    // Create project-scoped responsibility
    const createResp = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/responsibilities`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        name: 'Delivery Lead',
        scopeType: 'project',
        scopeId: projectId,
      });
    expect(createResp.status).toBe(201);
    const respId = createResp.body.data.responsibility.id as string;
    expect(createResp.body.data.responsibility.scopeName).toBe('Private Delivery');

    // Non-project-member cannot view private project responsibility (404) or be assigned (409)
    const outsiderViewResp = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/responsibilities/${respId}`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(outsiderViewResp.status).toBe(404);

    const assignOutsider = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: outsiderMembershipId, isInCharge: true });
    expect(assignOutsider.status).toBe(409);

    // Assign active project member as In-Charge
    const assignMember = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: memberMembershipId, isInCharge: true });
    expect(assignMember.status).toBe(201);

    // Removing project member atomically ends their project-scoped responsibility assignment
    const removeFromProj = await request(app)
      .delete(
        `/api/v1/workspaces/${workspaceId}/projects/${projectId}/members/${memberMembershipId}`,
      )
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(removeFromProj.status).toBe(200);

    const historyRes = await request(app)
      .get(
        `/api/v1/workspaces/${workspaceId}/responsibilities/${respId}/assignments?includeHistory=true`,
      )
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.items[0].status).toBe('ended');
    expect(historyRes.body.data.items[0].endReason).toBe('project_member_removed');
  });
});
