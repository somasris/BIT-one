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

describe('@bitone/api availability integration (PostgreSQL)', () => {
  const app = createApp();

  beforeAll(async () => {
    loadTestEnv({ emailProvider: 'test' });
    await connectDatabase();
  });

  beforeEach(async () => {
    await prisma.availabilityException.deleteMany();
    await prisma.availabilityScheduleSlot.deleteMany();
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

  it('supports weekly schedule CRUD, preserves historical exceptions, redacts private reasons, detects conflicts, and enforces workspace isolation', async () => {
    const owner = await registerUser(app, 'owner@bitone.dev', 'Owner');
    const member = await registerUser(app, 'member@bitone.dev', 'Member');
    const outsider = await registerUser(app, 'outsider@bitone.dev', 'Outsider');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Avail Core', slug: 'avail-core' });
    expect(wsRes.status).toBe(201);
    const workspaceId = wsRes.body.data.workspace.id as string;

    const ws2Res = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${outsider.accessToken}`)
      .send({ name: 'Other WS', slug: 'other-ws' });
    expect(ws2Res.status).toBe(201);

    const memberRole = (await prisma.role.findFirst({
      where: { key: 'workspace_member', scopeType: 'workspace' },
    }))!;
    const memberMembership = await prisma.workspaceMembership.create({
      data: { workspaceId, userId: member.userId, status: 'active', department: 'Engineering' },
    });
    await prisma.userRoleAssignment.create({
      data: {
        userId: member.userId,
        roleId: memberRole.id,
        scopeType: 'workspace',
        scopeId: workspaceId,
      },
    });

    // 1. Unconfigured schedule -> unknown
    const initialRes = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/availability/me?from=2026-12-21&to=2026-12-22`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(initialRes.status).toBe(200);
    expect(initialRes.body.data.availability.hasConfiguredSchedule).toBe(false);
    expect(initialRes.body.data.availability.days[0].status).toBe('unknown');

    // 2. Set weekly schedule (Mon & Wed)
    const schedRes = await request(app)
      .put(`/api/v1/workspaces/${workspaceId}/availability/me/schedule`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({
        slots: [
          { dayOfWeek: 1, startTime: '09:00', endTime: '12:00' },
          { dayOfWeek: 1, startTime: '13:00', endTime: '17:00' },
          { dayOfWeek: 3, startTime: '10:00', endTime: '16:00' },
        ],
      });
    expect(schedRes.status).toBe(200);
    expect(schedRes.body.data.slots).toHaveLength(3);

    // 3. Create private all-day unavailable exception on 2026-12-21 (Mon)
    const exRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/availability/me/exceptions`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({
        kind: 'unavailable',
        isAllDay: true,
        allDayStartDate: '2026-12-21',
        allDayEndDate: '2026-12-22',
        reason: 'Medical appointment',
        isReasonPrivate: true,
      });
    expect(exRes.status).toBe(201);
    const exceptionId = exRes.body.data.exception.id as string;
    expect(exRes.body.data.exception.reason).toBe('Medical appointment');

    // 4. Updating weekly schedule does NOT destroy historical exceptions
    const schedUpdateRes = await request(app)
      .put(`/api/v1/workspaces/${workspaceId}/availability/me/schedule`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({
        slots: [{ dayOfWeek: 1, startTime: '09:00', endTime: '17:00' }],
      });
    expect(schedUpdateRes.status).toBe(200);

    // 5. Owner views member availability: sees 'unavailable' on 2026-12-21, but private reason is REDACTED
    const ownerViewRes = await request(app)
      .get(
        `/api/v1/workspaces/${workspaceId}/people/${memberMembership.id}/availability?from=2026-12-21&to=2026-12-22`,
      )
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerViewRes.status).toBe(200);
    expect(ownerViewRes.body.data.availability.days[0].status).toBe('unavailable');
    expect(ownerViewRes.body.data.availability.days[0].exceptions[0].reason).toBeNull();
    expect(ownerViewRes.body.data.availability.days[0].exceptions[0].isReasonRedacted).toBe(true);

    // 6. Workspace availability calendar with department filter
    const calRes = await request(app)
      .get(
        `/api/v1/workspaces/${workspaceId}/availability/calendar?from=2026-12-21&to=2026-12-22&department=Eng`,
      )
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(calRes.status).toBe(200);
    expect(calRes.body.data.members).toHaveLength(1);
    expect(calRes.body.data.members[0].membershipId).toBe(memberMembership.id);

    // 7. Scheduling conflict check
    const conflictRes = await request(app)
      .get(
        `/api/v1/workspaces/${workspaceId}/availability/conflicts?membershipIds=${memberMembership.id}&from=2026-12-21&to=2026-12-22`,
      )
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(conflictRes.status).toBe(200);
    expect(conflictRes.body.data.hasConflicts).toBe(true);
    expect(conflictRes.body.data.conflicts.length).toBeGreaterThanOrEqual(1);

    // 8. Owner cannot modify member's exception (404), outsider cannot access workspace (403)
    const ownerDel = await request(app)
      .delete(`/api/v1/workspaces/${workspaceId}/availability/me/exceptions/${exceptionId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerDel.status).toBe(404);

    const outsiderCal = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/availability/calendar?from=2026-12-21&to=2026-12-22`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(outsiderCal.status).toBe(403);

    // 9. Member deletes own exception
    const memberDel = await request(app)
      .delete(`/api/v1/workspaces/${workspaceId}/availability/me/exceptions/${exceptionId}`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(memberDel.status).toBe(200);
  });
});
