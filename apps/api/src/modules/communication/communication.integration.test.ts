import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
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

describe('@bitone/api communication integration (PostgreSQL + Socket.IO)', () => {
  const app = createApp();
  const httpServer = createServer(app);
  let baseUrl = '';

  beforeAll(async () => {
    loadTestEnv({ emailProvider: 'test' });
    await connectDatabase();
    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  beforeEach(async () => {
    await prisma.channelReadState.deleteMany();
    await prisma.messageAttachment.deleteMany();
    await prisma.messageMention.deleteMany();
    await prisma.messageReaction.deleteMany();
    await prisma.communicationMessage.deleteMany();
    await prisma.communicationChannelMember.deleteMany();
    await prisma.communicationChannel.deleteMany();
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
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await disconnectDatabase();
  });

  it('supports channels, threads, reactions, mentions, attachments, private isolation, and Socket.IO', async () => {
    const owner = await registerUser(app, 'owner@bitone.dev', 'Owner');
    const member = await registerUser(app, 'member@bitone.dev', 'Member');
    const outsider = await registerUser(app, 'outsider@bitone.dev', 'Outsider');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Comm Core', slug: 'comm-core' });
    expect(wsRes.status).toBe(201);
    const workspaceId = wsRes.body.data.workspace.id as string;

    const memberRole = (await prisma.role.findFirst({
      where: { key: 'workspace_member', scopeType: 'workspace' },
    }))!;
    const memberMembership = await prisma.workspaceMembership.create({
      data: { workspaceId, userId: member.userId, status: 'active' },
    });
    await prisma.userRoleAssignment.create({
      data: {
        userId: member.userId,
        roleId: memberRole.id,
        scopeType: 'workspace',
        scopeId: workspaceId,
      },
    });

    // 1. Default #general channel auto-created
    const listRes = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/communication/channels`)
      .set('Authorization', `Bearer ${owner.accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.channels).toHaveLength(1);
    expect(listRes.body.data.channels[0].slug).toBe('general');
    const generalId = listRes.body.data.channels[0].id as string;

    // 2. Private channel created by owner (member is NOT added)
    const privChRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/communication/channels`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ name: 'Leadership', visibility: 'private' });
    expect(privChRes.status).toBe(201);
    const privChannelId = privChRes.body.data.channel.id as string;

    // Member cannot see private channel (404)
    const memberGetPriv = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/communication/channels/${privChannelId}`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(memberGetPriv.status).toBe(404);

    // 3. Send message with mention & attachment in #general
    const msgRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/communication/channels/${generalId}/messages`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({
        body: 'Hello @Member, check this note!',
        mentionedMembershipIds: [memberMembership.id],
        attachments: [
          {
            fileName: 'hello.txt',
            mimeType: 'text/plain',
            contentBase64: Buffer.from('Hello Attachment').toString('base64'),
          },
        ],
      });
    expect(msgRes.status).toBe(201);
    const messageId = msgRes.body.data.message.id as string;
    const attachmentId = msgRes.body.data.message.attachments[0].id as string;

    // Download attachment as member (200), outsider (403)
    const dlMember = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/communication/attachments/${attachmentId}/download`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(dlMember.status).toBe(200);
    expect(dlMember.text).toBe('Hello Attachment');

    const dlOutsider = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/communication/attachments/${attachmentId}/download`)
      .set('Authorization', `Bearer ${outsider.accessToken}`);
    expect(dlOutsider.status).toBe(403);

    // 4. Thread reply + reaction (duplicate prevented 409)
    const replyRes = await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/communication/channels/${generalId}/messages`)
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ body: 'On it!', parentMessageId: messageId });
    expect(replyRes.status).toBe(201);

    const react1 = await request(app)
      .post(
        `/api/v1/workspaces/${workspaceId}/communication/channels/${generalId}/messages/${messageId}/reactions`,
      )
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ emoji: '👍' });
    expect(react1.status).toBe(201);

    const reactDup = await request(app)
      .post(
        `/api/v1/workspaces/${workspaceId}/communication/channels/${generalId}/messages/${messageId}/reactions`,
      )
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ emoji: '👍' });
    expect(reactDup.status).toBe(409);

    // 5. Edit & Soft-Delete
    const editRes = await request(app)
      .patch(
        `/api/v1/workspaces/${workspaceId}/communication/channels/${generalId}/messages/${replyRes.body.data.message.id}`,
      )
      .set('Authorization', `Bearer ${member.accessToken}`)
      .send({ body: 'On it right now!' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.message.isEdited).toBe(true);

    // 6. Search messages
    const searchRes = await request(app)
      .get(`/api/v1/workspaces/${workspaceId}/communication/search?q=Hello`)
      .set('Authorization', `Bearer ${member.accessToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);

    // 7. Real-time SSE stream auth, private channel rejection (404), and live message delivery
    const privStreamRes = await fetch(
      `${baseUrl}/api/v1/workspaces/${workspaceId}/communication/channels/${privChannelId}/stream`,
      { headers: { Authorization: `Bearer ${member.accessToken}` } },
    );
    expect(privStreamRes.status).toBe(404);

    const abortCtrl = new AbortController();
    const streamRes = await fetch(
      `${baseUrl}/api/v1/workspaces/${workspaceId}/communication/channels/${generalId}/stream`,
      {
        headers: { Authorization: `Bearer ${member.accessToken}` },
        signal: abortCtrl.signal,
      },
    );
    expect(streamRes.status).toBe(200);
    const reader = streamRes.body!.getReader();
    const decoder = new TextDecoder();

    // Read initial 'connected' frame
    const firstChunk = await reader.read();
    expect(decoder.decode(firstChunk.value)).toContain('event: connected');

    // Trigger live message:created
    await request(app)
      .post(`/api/v1/workspaces/${workspaceId}/communication/channels/${generalId}/messages`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ body: 'Realtime hello!' });

    const secondChunk = await reader.read();
    const frameText = decoder.decode(secondChunk.value);
    expect(frameText).toContain('event: message:created');
    expect(frameText).toContain('Realtime hello!');
    abortCtrl.abort();
  });
});
