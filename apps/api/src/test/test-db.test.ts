import { describe, expect, it } from 'vitest';
import { assertTestDatabaseUrl, deriveTestDatabaseUrl } from './test-db.js';

describe('@bitone/api test database isolation guard', () => {
  it('derives a *_test database name from a development DATABASE_URL', () => {
    expect(
      deriveTestDatabaseUrl('postgresql://postgres:secret@localhost:5432/bitone?schema=public'),
    ).toBe('postgresql://postgres:secret@localhost:5432/bitone_test?schema=public');
    expect(deriveTestDatabaseUrl('postgresql://postgres:secret@localhost:5432/bitone_test')).toBe(
      'postgresql://postgres:secret@localhost:5432/bitone_test',
    );
  });

  it('rejects non-test databases so integration tests cannot wipe dev or prod data', () => {
    expect(() =>
      assertTestDatabaseUrl('postgresql://postgres:secret@localhost:5432/bitone?schema=public'),
    ).toThrow(/non-test database "bitone"/);
    expect(() =>
      assertTestDatabaseUrl(
        'postgresql://postgres:secret@localhost:5432/bitone_test?schema=public',
      ),
    ).not.toThrow();
  });
});
