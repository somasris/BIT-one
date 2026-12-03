import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { resetEnvCache } from '../../config/env.js';
import { clearCapturedEmails, getCapturedInvitationEmails } from '../../lib/email.js';
import { connectDatabase, disconnectDatabase, prisma } from '../../lib/prisma.js';
import { seedRbac } from '../rbac/rbac.seed.js';
import { seedInitialWorkspace } from './workspace.seed.js';

function loadApiEnvIfMissing(): void {
  if (!process.env.DATABASE_URL) {
    const envPath = resolve(process.cwd(), '.env');
    if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
      process.loadEnvFile(envPath);
    }
  }
  process.env.EMAIL_PROVIDER = 'test';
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

function extractTokenFromAcceptUrl(acceptUrl: string): string {
  const url = new URL(acceptUrl);
  return url.searchParams.get('token') ?? '';
}

describe('@bitone/api workspace module integration (PostgreSQL)', () => {
  const app = createApp();

  beforeAll(async () => {
    loadApiEnvIfMissing();
    await connectDatabase();
  });

  beforeEach(async () => {
    clearCapturedEmails();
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

  it('idempotently seeds PS Core initial workspace and assigns bootstrap admin as owner', async () => {
    const admin = await registerUser(app, 'admin@example.com', 'Admin User');
    await seedInitialWorkspace(prisma, { bootstrapAdminEmail: 'admin@example.com' });
    const secondRun = await seedInitialWorkspace(prisma, {
      bootstrapAdminEmail: 'admin@example.com',
    });

    expect(secondRun.created).toBe(false);

    const listRes = await request(app)
      .get('/api/v1/workspaces')
      .set('Authorization', `Bearer ${admin.accessToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.workspaces).toHaveLength(1);
    expect(listRes.body.data.workspaces[0].name).toBe('PS Core');
    expect(listRes.body.data.workspaces[0].slug).toBe('ps-core');
  });

  it('creates workspace, settings, owner membership, and enforces strict cross-workspace isolation', async () => {
    const alice = await registerUser(app, 'alice@example.com', 'Alice');
    const bob = await registerUser(app, 'bob@example.com', 'Bob');

    const createARes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ name: 'Alpha Team', description: 'Workspace A' });
    expect(createARes.status).toBe(201);
    const wsAId = createARes.body.data.workspace.id as string;

    const createBRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({ name: 'Beta Team', description: 'Workspace B' });
    expect(createBRes.status).toBe(201);
    const wsBId = createBRes.body.data.workspace.id as string;

    // Alice cannot access Bob's workspace (non-member -> 403)
    const getBAsAlice = await request(app)
      .get(`/api/v1/workspaces/${wsBId}`)
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(getBAsAlice.status).toBe(403);

    // Alice cannot switch to Bob's workspace
    const switchBAsAlice = await request(app)
      .post('/api/v1/workspaces/switch')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ workspaceId: wsBId });
    expect(switchBAsAlice.status).toBe(403);

    // Alice cannot tamper workspaceId in body when updating settings
    const tamperRes = await request(app)
      .patch(`/api/v1/workspaces/${wsAId}/settings`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ timezone: 'America/New_York', workspaceId: wsBId });
    expect(tamperRes.status).toBe(400);

    // Legitimate settings update on Workspace A succeeds
    const settingsRes = await request(app)
      .patch(`/api/v1/workspaces/${wsAId}/settings`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ timezone: 'America/New_York', allowMemberInvites: true });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data.settings.timezone).toBe('America/New_York');
  });

  it('supports full invitation lifecycle, duplicate prevention, wrong-email rejection, and membership revocation', async () => {
    const owner = await registerUser(app, 'owner@example.com', 'Owner');
    const invitee = await registerUser(app, 'invitee@example.com', 'Invitee');
    const intruder = await registerUser(app, 'intruder@example.com', 'Intruder');

    const createRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Gamma Lab' });
    const wsId = createRes.body.data.workspace.id as string;

    // Invite invitee@example.com
    const inviteRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/invitations`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ email: 'invitee@example.com' });
    expect(inviteRes.status).toBe(201);

    // Duplicate pending invitation rejected with 409
    const dupRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/invitations`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ email: 'invitee@example.com' });
    expect(dupRes.status).toBe(409);

    const captured = getCapturedInvitationEmails();
    expect(captured).toHaveLength(1);
    const token = extractTokenFromAcceptUrl(captured[0]!.acceptUrl ?? '');
    expect(captured[0]!.token).toBe(token);
    expect(token.length).toBeGreaterThan(16);

    // Intruder (wrong email) cannot accept
    const intruderAccept = await request(app)
      .post(`/api/v1/invitations/${token}/accept`)
      .set('Authorization', `Bearer ${intruder.accessToken}`);
    expect(intruderAccept.status).toBe(403);

    // Invitee sees pending invitation in /invitations/me
    const myInvitesRes = await request(app)
      .get('/api/v1/invitations/me')
      .set('Authorization', `Bearer ${invitee.accessToken}`);
    expect(myInvitesRes.status).toBe(200);
    expect(myInvitesRes.body.data.invitations).toHaveLength(1);

    // Invitee accepts invitation
    const acceptRes = await request(app)
      .post(`/api/v1/invitations/${token}/accept`)
      .set('Authorization', `Bearer ${invitee.accessToken}`);
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.workspace.id).toBe(wsId);

    // Invitee can now switch to workspace and read it
    const switchRes = await request(app)
      .post('/api/v1/workspaces/switch')
      .set('Authorization', `Bearer ${invitee.accessToken}`)
      .send({ workspaceId: wsId });
    expect(switchRes.status).toBe(200);
    expect(switchRes.body.data.permissions).toContain('workspace:read');

    // Reusing already-accepted token fails
    const reuseRes = await request(app)
      .post(`/api/v1/invitations/${token}/accept`)
      .set('Authorization', `Bearer ${invitee.accessToken}`);
    expect(reuseRes.status).toBe(409);

    // Owner suspends invitee -> invitee immediately loses access
    const membersRes = await request(app)
      .get(`/api/v1/workspaces/${wsId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    const inviteeMember = (
      membersRes.body.data.members as Array<{ id: string; userId: string }>
    ).find((m) => m.userId === invitee.userId);
    expect(inviteeMember).toBeDefined();

    const suspendRes = await request(app)
      .patch(`/api/v1/workspaces/${wsId}/members/${inviteeMember!.id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ status: 'suspended' });
    expect(suspendRes.status).toBe(200);

    const suspendedGet = await request(app)
      .get(`/api/v1/workspaces/${wsId}`)
      .set('Authorization', `Bearer ${invitee.accessToken}`);
    expect(suspendedGet.status).toBe(403);
  });

  it('enforces last-owner guardrail and workspace deactivation/reactivation lifecycle', async () => {
    const owner = await registerUser(app, 'solo@example.com', 'Solo Owner');

    const createRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Solo Space' });
    const wsId = createRes.body.data.workspace.id as string;

    // Last owner cannot leave
    const leaveRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/leave`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(leaveRes.status).toBe(409);

    // Owner deactivates workspace -> normal read blocked (403), reactivate allowed
    const deactivateRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/deactivate`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(deactivateRes.status).toBe(200);
    expect(deactivateRes.body.data.workspace.status).toBe('inactive');

    const readInactive = await request(app)
      .get(`/api/v1/workspaces/${wsId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(readInactive.status).toBe(403);

    const activateRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/activate`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(activateRes.status).toBe(200);
    expect(activateRes.body.data.workspace.status).toBe('active');
  });
});
