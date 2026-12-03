import { describe, expect, it } from 'vitest';
import {
  addGroupMemberSchema,
  createGroupSchema,
  listGroupsQuerySchema,
  normalizeGroupSlug,
  peopleDirectoryQuerySchema,
  updateGroupMemberRoleSchema,
  updateGroupSchema,
  updateMemberProfileSchema,
} from './people-groups.js';

describe('people-groups shared schemas', () => {
  it('normalizes group slugs cleanly', () => {
    expect(normalizeGroupSlug('  Core Engineering Team!  ')).toBe('core-engineering-team');
    expect(normalizeGroupSlug('Design & UX')).toBe('design-ux');
  });

  it('applies defaults for peopleDirectoryQuerySchema and rejects invalid status', () => {
    const parsed = peopleDirectoryQuerySchema.parse({});
    expect(parsed).toEqual({
      page: 1,
      limit: 20,
      sortBy: 'displayName',
      sortOrder: 'asc',
    });

    expect(() => peopleDirectoryQuerySchema.parse({ status: 'unknown' })).toThrow();
  });

  it('enforces strict fields and non-empty updates on updateMemberProfileSchema', () => {
    expect(() => updateMemberProfileSchema.parse({})).toThrow();
    expect(() =>
      updateMemberProfileSchema.parse({ jobTitle: 'Lead', workspaceId: '123' }),
    ).toThrow();

    const parsed = updateMemberProfileSchema.parse({ jobTitle: '  ', bio: 'Hello' });
    expect(parsed).toEqual({ jobTitle: null, bio: 'Hello' });
  });

  it('validates createGroupSchema and updateGroupSchema', () => {
    const created = createGroupSchema.parse({ name: 'Platform Ops' });
    expect(created).toEqual({ name: 'Platform Ops', visibility: 'public' });

    expect(() => createGroupSchema.parse({ name: 'A' })).toThrow();
    expect(() => updateGroupSchema.parse({})).toThrow();
  });

  it('validates group query and membership schemas', () => {
    expect(listGroupsQuerySchema.parse({})).toEqual({
      page: 1,
      limit: 20,
      status: 'active',
      membership: 'all',
      sortBy: 'name',
      sortOrder: 'asc',
    });

    const id = '11111111-1111-4111-8111-111111111111';
    expect(addGroupMemberSchema.parse({ membershipId: id })).toEqual({
      membershipId: id,
      role: 'member',
    });
    expect(updateGroupMemberRoleSchema.parse({ role: 'leader' })).toEqual({ role: 'leader' });
  });
});
