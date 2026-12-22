import type { Response } from 'express';

interface ChannelSubscriber {
  userId: string;
  res: Response;
}

const channelRooms = new Map<string, Set<ChannelSubscriber>>();

export function channelRoomName(workspaceId: string, channelId: string): string {
  return `ws:${workspaceId}:ch:${channelId}`;
}

export function subscribeToChannelStream(
  workspaceId: string,
  channelId: string,
  userId: string,
  res: Response,
): () => void {
  const room = channelRoomName(workspaceId, channelId);
  let set = channelRooms.get(room);
  if (!set) {
    set = new Set();
    channelRooms.set(room, set);
  }

  const sub: ChannelSubscriber = { userId, res };
  set.add(sub);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });
  res.write(`event: connected\ndata: ${JSON.stringify({ workspaceId, channelId })}\n\n`);

  const keepAlive = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 25_000);

  return () => {
    clearInterval(keepAlive);
    set?.delete(sub);
    if (set && set.size === 0) {
      channelRooms.delete(room);
    }
  };
}

export function emitToChannel(
  workspaceId: string,
  channelId: string,
  event: string,
  payload: unknown,
): void {
  const set = channelRooms.get(channelRoomName(workspaceId, channelId));
  if (!set || set.size === 0) return;

  const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const sub of set) {
    if (!sub.res.writableEnded) {
      sub.res.write(frame);
    }
  }
}

export async function evictUserFromChannelRoom(
  workspaceId: string,
  channelId: string,
  userId: string,
): Promise<void> {
  const room = channelRoomName(workspaceId, channelId);
  const set = channelRooms.get(room);
  if (!set) return;

  for (const sub of Array.from(set)) {
    if (sub.userId === userId) {
      set.delete(sub);
      if (!sub.res.writableEnded) {
        sub.res.end();
      }
    }
  }
  if (set.size === 0) {
    channelRooms.delete(room);
  }
}
