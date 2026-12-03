import { describe, expect, it, vi } from 'vitest';
import { checkDatabaseHealth, connectDatabase, disconnectDatabase, prisma } from './prisma.js';

describe('@bitone/api prisma lifecycle and health helpers', () => {
  it('connects and disconnects via PrismaClient lifecycle methods', async () => {
    const connectSpy = vi.spyOn(prisma, '$connect').mockResolvedValueOnce();
    const disconnectSpy = vi.spyOn(prisma, '$disconnect').mockResolvedValueOnce();

    await expect(connectDatabase()).resolves.toBeUndefined();
    await expect(disconnectDatabase()).resolves.toBeUndefined();

    expect(connectSpy).toHaveBeenCalledTimes(1);
    expect(disconnectSpy).toHaveBeenCalledTimes(1);

    connectSpy.mockRestore();
    disconnectSpy.mockRestore();
  });

  it('returns "up" when database query succeeds', async () => {
    const spy = vi.spyOn(prisma, '$queryRaw').mockResolvedValueOnce([{ '?column?': 1 }]);
    await expect(checkDatabaseHealth()).resolves.toBe('up');
    spy.mockRestore();
  });

  it('returns "down" when database query rejects', async () => {
    const spy = vi.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(new Error('DB unreachable'));
    await expect(checkDatabaseHealth()).resolves.toBe('down');
    spy.mockRestore();
  });
});
