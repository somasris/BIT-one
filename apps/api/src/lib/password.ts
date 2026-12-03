import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

// Precomputed dummy hash used to equalize timing when a login email does not exist.
const DUMMY_PASSWORD_HASH =
  'scrypt$N=16384,r=8,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function deriveKey(
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(key);
    });
  });
}

/**
 * Hashes a plaintext password using Node.js built-in crypto.scrypt with a unique random salt.
 * Format: scrypt$N=16384,r=8,p=1$<salt_base64url>$<derived_key_base64url>
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await deriveKey(password, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P);
  return `scrypt$N=${SCRYPT_N},r=${SCRYPT_R},p=${SCRYPT_P}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  const [scheme, paramsPart, saltPart, keyPart] = parts;
  if (parts.length !== 4 || scheme !== 'scrypt' || !paramsPart || !saltPart || !keyPart) {
    return false;
  }

  const paramEntries = new Map(
    paramsPart.split(',').map((pair) => {
      const [k, v] = pair.split('=');
      return [k, Number(v)] as const;
    }),
  );

  const n = paramEntries.get('N');
  const r = paramEntries.get('r');
  const p = paramEntries.get('p');
  if (
    !n ||
    !r ||
    !p ||
    !Number.isInteger(n) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    n <= 0 ||
    r <= 0 ||
    p <= 0
  ) {
    return false;
  }

  const salt = Buffer.from(saltPart, 'base64url');
  const expected = Buffer.from(keyPart, 'base64url');
  if (salt.length === 0 || expected.length !== KEY_LENGTH) {
    return false;
  }

  const actual = await deriveKey(password, salt, n, r, p);
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

export async function verifyDummyPassword(password: string): Promise<void> {
  await verifyPassword(password, DUMMY_PASSWORD_HASH);
}
