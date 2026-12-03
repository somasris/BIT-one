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

describe('@bitone/api groups & access control integration (PostgreSQL)', () => {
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

  it('enforces OD-5.1 (viewer self-join blocked) and OD-5.2 (strict private group isolation even from workspace owner/admin)', async () => {
    const owner = await registerUser(app, 'owner@example.com', 'Owner');
    const member = await registerUser(app, 'member@example.com', 'Member');
    const viewer = await registerUser(app, 'viewer@example.com', 'Viewer');
    const admin = await registerUser(app, 'admin@example.com', 'Admin');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Group Space' });
    const wsId = wsRes.body.data.workspace.id as string;

    const viewerRole = await prisma.role.findFirstOrThrow({
      where: { key: 'workspace_viewer', scopeType: 'workspace' },
    });
    const adminRole = await prisma.role.findFirstOrThrow({
      where: { key: 'workspace_admin', scopeType: 'workspace' },
    });

    const addMemberRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: member.userId });
    const memberMembershipId = addMemberRes.body.data.member.id as string;

    const addViewerRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: viewer.userId, roleId: viewerRole.id });
    expect(addViewerRes.status).toBe(201);

    const addAdminRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: admin.userId, roleId: adminRole.id });
    expect(addAdminRes.status).toBe(201);

    // Owner creates a public group
    const pubGroupRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Open Guild', visibility: 'public' });
    expect(pubGroupRes.status).toBe(201);
    const pubGroupId = pubGroupRes.body.data.group.id as string;
    expect(pubGroupRes.body.data.group.myGroupRole).toBe('leader');

    // OD-5.1: Viewer cannot self-join public group (403)
    const viewerJoin = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${pubGroupId}/join`)
      .set('Authorization', `Bearer ${viewer.accessToken}`);
    expect(viewerJoin.status).toBe(403);

    // Member CAN self-join public group
    const memberJoin = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${pubGroupId}/join`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(memberJoin.status).toBe(200);
    expect(memberJoin.body.data.group.myGroupRole).toBe('member');

    // Admin creates a PRIVATE group and adds Member, but NOT Owner
    const privGroupRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ name: 'Secret Ops', visibility: 'private' });
    expect(privGroupRes.status).toBe(201);
    const privGroupId = privGroupRes.body.data.group.id as string;

    const addToPriv = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${privGroupId}/members`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ membershipId: memberMembershipId, role: 'member' });
    expect(addToPriv.status).toBe(201);

    // OD-5.2: Workspace Owner (non-member) CANNOT see private group in directory, detail, members, or Member's profile
    const ownerList = await request(app)
      .get(`/api/v1/workspaces/${wsId}/groups`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data.items.map((g: { id: string }) => g.id)).toEqual([pubGroupId]);

    const ownerGetPriv = await request(app)
      .get(`/api/v1/workspaces/${wsId}/groups/${privGroupId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerGetPriv.status).toBe(404);

    const ownerGetPrivMembers = await request(app)
      .get(`/api/v1/workspaces/${wsId}/groups/${privGroupId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerGetPrivMembers.status).toBe(404);

    const ownerViewMemberProfile = await request(app)
      .get(`/api/v1/workspaces/${wsId}/people/${memberMembershipId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerViewMemberProfile.status).toBe(200);
    expect(ownerViewMemberProfile.body.data.profile.groups.map((g: { id: string }) => g.id)).toEqual([
      pubGroupId,
    ]);

    // Member (who IS in Secret Ops) sees both groups
    const memberList = await request(app)
      .get(`/api/v1/workspaces/${wsId}/groups`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(memberList.status).toBe(200);
    expect(memberList.body.data.items).toHaveLength(2);
  });

  it('enforces OD-5.3 (archive read-only), OD-5.4 (archive requires group:delete), OD-5.5 (last leader), and leader isolation', async () => {
    const owner = await registerUser(app, 'owner2@example.com', 'Owner Two');
    const leadUser = await registerUser(app, 'lead@example.com', 'Group Lead');
    const peerUser = await registerUser(app, 'peer@example.com', 'Peer Member');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Alpha Org' });
    const wsId = wsRes.body.data.workspace.id as string;

    // Also create Workspace B for cross-workspace negative test
    const wsBRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${peerUser.accessToken}`)
      .send({ name: 'Beta Org' });
    const wsBMembershipId = wsBRes.body.data.workspace.membershipId as string;

    const addLead = await request(app)
      .post(`/api/v1/workspaces/${wsId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: leadUser.userId });
    const leadMembershipId = addLead.body.data.member.id as string;

    const addPeer = await request(app)
      .post(`/api/v1/workspaces/${wsId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: peerUser.userId });
    const peerMembershipId = addPeer.body.data.member.id as string;

    // Owner creates Group 1 and Group 2
    const g1Res = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Group One', visibility: 'public' });
    const g1Id = g1Res.body.data.group.id as string;

    const g2Res = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Group Two', visibility: 'public' });
    const g2Id = g2Res.body.data.group.id as string;

    // Promote leadUser to leader in Group 1, and remove Owner so leadUser is the sole leader of Group 1
    await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${g1Id}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: leadMembershipId, role: 'leader' });

    const ownerLeaveG1 = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${g1Id}/leave`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerLeaveG1.status).toBe(200);

    // Group 1 leader can update Group 1 metadata and add Peer to Group 1
    const leadUpdateG1 = await request(app)
      .patch(`/api/v1/workspaces/${wsId}/groups/${g1Id}`)
      .set('Authorization', `Bearer ${leadUser.accessToken}`)
      .send({ description: 'Updated by group leader' });
    expect(leadUpdateG1.status).toBe(200);

    const leadAddPeer = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${g1Id}/members`)
      .set('Authorization', `Bearer ${leadUser.accessToken}`)
      .send({ membershipId: peerMembershipId, role: 'member' });
    expect(leadAddPeer.status).toBe(201);

    // Cross-workspace add attempt must fail (404 active workspace member not found)
    const crossWsAdd = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${g1Id}/members`)
      .set('Authorization', `Bearer ${leadUser.accessToken}`)
      .send({ membershipId: wsBMembershipId, role: 'member' });
    expect(crossWsAdd.status).toBe(404);

    // Leader of Group 1 CANNOT update Group 2 or manage workspace members
    const leadUpdateG2 = await request(app)
      .patch(`/api/v1/workspaces/${wsId}/groups/${g2Id}`)
      .set('Authorization', `Bearer ${leadUser.accessToken}`)
      .send({ name: 'Hijacked' });
    expect(leadUpdateG2.status).toBe(403);

    // OD-5.4: Group 1 leader CANNOT archive Group 1 (requires group:delete)
    const leadArchiveG1 = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${g1Id}/archive`)
      .set('Authorization', `Bearer ${leadUser.accessToken}`);
    expect(leadArchiveG1.status).toBe(403);

    // OD-5.5: Last leader CANNOT leave or be demoted while Group 1 is active
    const lastLeaderLeave = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${g1Id}/leave`)
      .set('Authorization', `Bearer ${leadUser.accessToken}`);
    expect(lastLeaderLeave.status).toBe(409);

    const lastLeaderDemote = await request(app)
      .patch(`/api/v1/workspaces/${wsId}/groups/${g1Id}/members/${leadMembershipId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ role: 'member' });
    expect(lastLeaderDemote.status).toBe(409);

    // Owner (has group:delete) archives Group 1 -> OD-5.3 preserves memberships as read-only
    const archiveRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${g1Id}/archive`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.data.group.status).toBe('archived');
    expect(archiveRes.body.data.group.memberCount).toBe(2);

    // While archived, membership mutations are blocked (409)
    const joinArchived = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${g1Id}/join`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(joinArchived.status).toBe(409);

    const leaveArchived = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${g1Id}/leave`)
      .set('Authorization', `Bearer ${peerUser.accessToken}`);
    expect(leaveArchived.status).toBe(409);

    // Unarchive restores active state with memberships intact
    const unarchiveRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/groups/${g1Id}/unarchive`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(unarchiveRes.status).toBe(200);
    expect(unarchiveRes.body.data.group.status).toBe('active');
    expect(unarchiveRes.body.data.group.memberCount).toBe(2);
  });
});
