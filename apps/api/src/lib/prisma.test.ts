import { describe, expect, it, vi } from 'vitest';
import { checkDatabaseHealth, prisma } from './prisma.js';

describe('@bitone/api prisma health helper', () => {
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
