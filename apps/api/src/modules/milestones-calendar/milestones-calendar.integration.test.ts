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
    .send({ email, displayName, password: 'Password123!' });
  expect(res.status).toBe(201);
  return {
    userId: res.body.data.user.id as string,
    accessToken: res.body.data.tokens.accessToken as string,
  };
}

describe('@bitone/api milestones-calendar integration (PostgreSQL)', () => {
  const app = createApp();

  beforeAll(async () => {
    loadTestEnv({ emailProvider: 'test' });
    await connectDatabase();
  });

  beforeEach(async () => {
    await prisma.calendarEvent.deleteMany();
    await prisma.taskComment.deleteMany();
    await prisma.taskAssignment.deleteMany();
    await prisma.task.deleteMany();
    await prisma.milestone.deleteMany();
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
    await seedRbac();
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  async function setupWorkspaceWithUsers() {
    const owner = await registerUser(app, 'owner@bitone.dev', 'Owner');
    const member = await registerUser(app, 'member@bitone.dev', 'Member');
    const outsider = await registerUser(app, 'outsider@bitone.dev', 'Outsider');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Eng Core', slug: 'eng-core' });
    expect(wsRes.status).toBe(201);
    const workspaceId = wsRes.body.data.workspace.id as string;

    // Add member directly to workspace with workspace_admin role so they can create a private project
    const memberRole = (await prisma.role.findFirst({
      where: { key: 'workspace_admin', scopeType: 'workspace' },
    }))!;
    await prisma.workspaceMembership.create({
      data: {
        workspaceId,
        userId: member.userId,
        status: 'active',
      },
    });
    await prisma.userRoleAssignment.create({
      data: {
        userId: member.userId,
        roleId: memberRole.id,
        scopeType: 'workspace',
        scopeId: workspaceId,
      },
    });

    // Other workspace for outsider
    const ws2Res = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${outsider.accessToken}`)
      .send({ name: 'Other WS', slug: 'other-ws' });
    expect(ws2Res.status).toBe(201);
    const otherWorkspaceId = ws2Res.body.data.workspace.id as string;

    return { owner, member, outsider, workspaceId, otherWorkspaceId };
  }

  it('supports milestone lifecycle, dynamic task progress, date conflict warnings, and archival', async () => {
    const { owner, workspaceId } = await setupWorkspaceWithUsers();

    const projRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Platform v1', visibility: 'public' });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.project.id as string;

    // Create milestone
    const msRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/milestones`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        title: 'Alpha Launch',
        startDate: '2026-12-01',
        targetDate: '2026-12-15',
      });
    expect(msRes.status).toBe(201);
    const milestoneId = msRes.body.data.milestone.id as string;
    expect(msRes.body.data.milestone.progress.progressPercent).toBe(0);

    // Create 3 tasks: 1 completed, 1 todo (out of bounds), 1 cancelled
    const t1 = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        title: 'Task 1',
        status: 'completed',
        milestoneId,
        dueDate: '2026-12-10',
      });
    expect(t1.status).toBe(201);
    expect(t1.body.data.task.milestone.id).toBe(milestoneId);

    const t2 = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        title: 'Task 2 Out of Bounds',
        status: 'todo',
        milestoneId,
        dueDate: '2026-12-20',
      });
    expect(t2.status).toBe(201);

    const t3 = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        title: 'Task 3 Cancelled',
        status: 'cancelled',
        milestoneId,
      });
    expect(t3.status).toBe(201);

    // Progress: 1 completed / 2 eligible (cancelled excluded) = 50%; 1 out-of-bounds warning
    const msDetail = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/milestones/${milestoneId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(msDetail.status).toBe(200);
    expect(msDetail.body.data.milestone.progress).toEqual({
      totalTaskCount: 2,
      completedTaskCount: 1,
      progressPercent: 50,
    });
    expect(msDetail.body.data.milestone.hasDateConflict).toBe(true);
    expect(msDetail.body.data.milestone.outOfBoundsTaskCount).toBe(1);

    // Workspace & Project Milestone List queries with coerced query params
    const listWsMs = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/milestones?limit=50&archived=active`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(listWsMs.status).toBe(200);
    expect(listWsMs.body.data).toHaveLength(1);

    const listProjMs = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/milestones?limit=50&archived=active`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(listProjMs.status).toBe(200);
    expect(listProjMs.body.data).toHaveLength(1);

    // Project Timeline
    const timelineRes = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/timeline`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(timelineRes.status).toBe(200);
    expect(timelineRes.body.data.timeline.milestones).toHaveLength(1);
    expect(timelineRes.body.data.timeline.summary.overallProgressPercent).toBe(50);

    // Complete -> Archive -> Read-only 409 -> Restore preserves 'completed'
    const compRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/milestones/${milestoneId}/complete`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(compRes.status).toBe(200);
    expect(compRes.body.data.milestone.status).toBe('completed');

    const archRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/milestones/${milestoneId}/archive`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(archRes.status).toBe(200);
    expect(archRes.body.data.milestone.isArchived).toBe(true);

    const patchArchived = await request(app)
      .patch(`/api/v1/workspaces/${workspaceId}/milestones/${milestoneId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ title: 'Should Fail' });
    expect(patchArchived.status).toBe(409);

    const restRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/milestones/${milestoneId}/restore`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(restRes.status).toBe(200);
    expect(restRes.body.data.milestone.isArchived).toBe(false);
    expect(restRes.body.data.milestone.status).toBe('completed');
  });

  it('enforces private project 404, private event isolation, timezone boundaries, and cross-workspace isolation', async () => {
    const { owner, member, outsider, workspaceId, otherWorkspaceId } =
      await setupWorkspaceWithUsers();

    // Update workspace timezone to America/New_York
    await prisma.workspaceSettings.update({
      where: { workspaceId },
      data: { timezone: 'America/New_York' },
    });

    // Private project created by member (owner is NOT a member!)
    const privProjRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ name: 'Secret Project', visibility: 'private' });
    expect(privProjRes.status).toBe(201);
    const privProjectId = privProjRes.body.data.project.id as string;

    const privMsRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${privProjectId}/milestones`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ title: 'Secret Milestone', targetDate: '2026-12-10' });
    expect(privMsRes.status).toBe(201);
    const privMilestoneId = privMsRes.body.data.milestone.id as string;

    // Private workspace event created by member
    const privEvtRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/calendar/events`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({
        title: '1:1 Confidential',
        visibility: 'private',
        isAllDay: true,
        allDayStartDate: '2026-12-10',
        allDayEndDate: '2026-12-11',
      });
    expect(privEvtRes.status).toBe(201);
    const privEventId = privEvtRes.body.data.event.id as string;

    // Public timed event created by owner
    const pubEvtRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/calendar/events`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        title: 'All Hands',
        visibility: 'public',
        isAllDay: false,
        startAt: '2026-12-10T15:00:00.000Z',
        endAt: '2026-12-10T16:00:00.000Z',
      });
    expect(pubEvtRes.status).toBe(201);
    const pubEventId = pubEvtRes.body.data.event.id as string;

    // Workspace owner (non-member of private project, non-owner of private event) receives 404
    const ownerPrivMs = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/milestones/${privMilestoneId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerPrivMs.status).toBe(404);

    const ownerPrivEvt = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/calendar/events/${privEventId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerPrivEvt.status).toBe(404);

    // Owner's Workspace Calendar sees only 'All Hands', never private milestone or private event
    const ownerCal = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/calendar?from=2026-12-01&to=2026-12-31`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerCal.status).toBe(200);
    expect(ownerCal.body.data.timezone).toBe('America/New_York');
    const ownerTitles = (ownerCal.body.data.items as Array<{ title: string }>).map((i) => i.title);
    expect(ownerTitles).toEqual(['All Hands']);

    // Member sees all 3 items
    const memberCal = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/calendar?from=2026-12-01&to=2026-12-31`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(memberCal.status).toBe(200);
    expect(memberCal.body.data.items).toHaveLength(3);

    // Cross-workspace isolation: outsider cannot access workspaceId or otherWorkspaceId->privEventId
    const crossWs = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/calendar?from=2026-12-01&to=2026-12-31`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(crossWs.status).toBe(403);

    const crossEvt = await request(app)
      .get(`/api/v1/workspaces/${otherWorkspaceId}/calendar/events/${pubEventId}`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(crossEvt.status).toBe(404);

    // Hard delete custom event
    const delRes = await request(app)
      .delete(`/api/v1/workspaces/${workspaceId}/calendar/events/${pubEventId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(delRes.status).toBe(200);

    const afterDel = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/calendar/events/${pubEventId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(afterDel.status).toBe(404);
  });
});
