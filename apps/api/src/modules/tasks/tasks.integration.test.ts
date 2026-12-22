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

describe('@bitone/api tasks integration (PostgreSQL)', () => {
  const app = createApp();

  beforeAll(async () => {
    loadTestEnv({ emailProvider: 'test' });
    await connectDatabase();
  });

  beforeEach(async () => {
    await prisma.taskComment.deleteMany();
    await prisma.taskAssignment.deleteMany();
    await prisma.task.deleteMany();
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

  it('supports task lifecycle, 1-level subtasks, assignments, comments, and member removal cleanup', async () => {
    const owner = await registerUser(app, 'owner@tasktest.dev', 'Owner User');
    const member = await registerUser(app, 'member@tasktest.dev', 'Member User');
    const outsider = await registerUser(app, 'outsider@tasktest.dev', 'Outsider User');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Task Workspace' });
    expect(wsRes.status).toBe(201);
    const workspaceId = wsRes.body.data.workspace.id as string;

    const addWsMember = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: member.userId });
    expect(addWsMember.status).toBe(201);
    const memberMembershipId = addWsMember.body.data.member.id as string;

    const projRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Core Delivery', visibility: 'public', status: 'active' });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.project.id as string;

    // Add member to project as 'member'
    const addProjMember = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ membershipId: memberMembershipId, role: 'member' });
    expect(addProjMember.status).toBe(201);

    // Create task with initial assignee
    const createTaskRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        title: 'Build Task API',
        priority: 'high',
        status: 'in_progress',
        dueDate: '2026-12-30',
        assigneeMembershipIds: [memberMembershipId],
      });
    expect(createTaskRes.status).toBe(201);
    const taskId = createTaskRes.body.data.task.id as string;
    expect(createTaskRes.body.data.task.assignees).toHaveLength(1);

    // One-level subtask allowed; depth 2 rejected
    const subtaskRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ title: 'Write integration tests', parentTaskId: taskId });
    expect(subtaskRes.status).toBe(201);
    const subtaskId = subtaskRes.body.data.task.id as string;

    const nestedRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ title: 'Too deep', parentTaskId: subtaskId });
    expect(nestedRes.status).toBe(400);

    // Member cannot assign without task:assign or lead role (OD-8.8)
    const forbiddenAssign = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/tasks/${subtaskId}/assignments`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ membershipId: memberMembershipId });
    expect(forbiddenAssign.status).toBe(403);

    // Complete and reopen maintains completedAt
    const completeRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ status: 'completed' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.task.completedAt).not.toBeNull();

    const reopenRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ status: 'in_review' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.data.task.completedAt).toBeNull();

    // Comments
    const commentRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ body: 'Ready for review' });
    expect(commentRes.status).toBe(201);

    // My Tasks & Member Tasks
    const myTasksRes = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/tasks/me`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(myTasksRes.status).toBe(200);
    expect(myTasksRes.body.data.items).toHaveLength(1);

    // Archive and restore preserves status
    const archiveRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/archive`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.data.task.isArchived).toBe(true);
    expect(archiveRes.body.data.task.status).toBe('in_review');

    const editArchivedRes = await request(app)
      .patch(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ title: 'Blocked' });
    expect(editArchivedRes.status).toBe(409);

    const restoreRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/restore`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.task.isArchived).toBe(false);
    expect(restoreRes.body.data.task.status).toBe('in_review');

    // Non-workspace outsider gets 403
    const outsiderRes = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(outsiderRes.status).toBe(403);

    // Removing project member atomically ends active TaskAssignment
    const removeMemberRes = await request(app)
      .delete(`/api/v1/workspaces/${workspaceId}/projects/${projectId}/members/${memberMembershipId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(removeMemberRes.status).toBe(200);

    const assignmentsAfter = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/tasks/${taskId}/assignments?status=all`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(assignmentsAfter.status).toBe(200);
    expect(assignmentsAfter.body.data.items[0].status).toBe('removed');
  });

  it('enforces 404 isolation for private project tasks and omits them from My Tasks / Member Tasks', async () => {
    const owner = await registerUser(app, 'priv-owner@tasktest.dev', 'Priv Owner');
    const member = await registerUser(app, 'priv-member@tasktest.dev', 'Priv Member');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Priv Workspace' });
    const workspaceId = wsRes.body.data.workspace.id as string;

    const addWsMember = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ userId: member.userId });
    expect(addWsMember.status).toBe(201);
    const memberMembershipId = addWsMember.body.data.member.id as string;

    // Owner creates a private project for member, then leaves so owner is NOT a project member
    const projRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        name: 'Secret Project',
        visibility: 'private',
        ownerMembershipId: memberMembershipId,
      });
    expect(projRes.status).toBe(201);
    const privateProjectId = projRes.body.data.project.id as string;

    const ownerLeaveRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${privateProjectId}/leave`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerLeaveRes.status).toBe(200);

    const taskRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/projects/${privateProjectId}/tasks`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ title: 'Secret Task', assigneeMembershipIds: [memberMembershipId] });
    expect(taskRes.status).toBe(201);
    const secretTaskId = taskRes.body.data.task.id as string;

    // Workspace owner receives 404 on private project task endpoints
    const ownerGetTask = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/tasks/${secretTaskId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerGetTask.status).toBe(404);

    // Owner viewing member's tasks omits private project task
    const ownerMemberTasks = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/people/${memberMembershipId}/tasks`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(ownerMemberTasks.status).toBe(200);
    expect(ownerMemberTasks.body.data.items).toHaveLength(0);
  });
});
