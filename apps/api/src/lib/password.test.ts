import { describe, expect, it } from 'vitest';
import { hashPassword, verifyDummyPassword, verifyPassword } from './password.js';

describe('@bitone/api password hashing (crypto.scrypt)', () => {
  it('hashes passwords with unique random salts and verifies correctly', async () => {
    const hash1 = await hashPassword('correct-horse-battery-staple');
    const hash2 = await hashPassword('correct-horse-battery-staple');

    expect(hash1).toMatch(/^scrypt\$N=16384,r=8,p=1\$/);
    expect(hash1).not.toBe(hash2);
    expect(hash1).not.toContain('correct-horse-battery-staple');

    expect(await verifyPassword('correct-horse-battery-staple', hash1)).toBe(true);
    expect(await verifyPassword('wrong-password', hash1)).toBe(false);
  });

  it('returns false for malformed stored hashes', async () => {
    expect(await verifyPassword('password123', 'not-a-valid-hash')).toBe(false);
    expect(await verifyPassword('password123', 'scrypt$bad$salt$key')).toBe(false);
    expect(await verifyPassword('password123', 'scrypt$N=0,r=8,p=1$c2FsdA$a2V5')).toBe(false);
    expect(await verifyPassword('password123', 'scrypt$N=16384,r=8,p=1$c2FsdA$short')).toBe(false);
  });

  it('executes dummy verification without throwing', async () => {
    await expect(verifyDummyPassword('any-password')).resolves.toBeUndefined();
  });
});
