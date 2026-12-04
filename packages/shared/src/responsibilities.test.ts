import { describe, expect, it } from 'vitest';
import {
  assignResponsibilitySchema,
  createResponsibilitySchema,
  normalizeResponsibilitySlug,
  transferResponsibilitySchema,
} from './responsibilities.js';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';

describe('responsibilities shared schemas', () => {
  it('normalizes responsibility slugs', () => {
    expect(normalizeResponsibilitySlug('  Frontend Development! ')).toBe('frontend-development');
    expect(normalizeResponsibilitySlug('QA & Release In-Charge')).toBe('qa-release-in-charge');
    expect(normalizeResponsibilitySlug('a')).toBe('responsibility');
  });

  it('validates workspace vs group scope rules (OD-6.3)', () => {
    const validWorkspace = createResponsibilitySchema.safeParse({
      name: 'Frontend Development',
      scopeType: 'workspace',
    });
    expect(validWorkspace.success).toBe(true);

    const workspaceWithScopeId = createResponsibilitySchema.safeParse({
      name: 'Frontend Development',
      scopeType: 'workspace',
      scopeId: UUID_1,
    });
    expect(workspaceWithScopeId.success).toBe(false);

    const groupWithoutScopeId = createResponsibilitySchema.safeParse({
      name: 'Team In-Charge',
      scopeType: 'group',
    });
    expect(groupWithoutScopeId.success).toBe(false);

    const validGroup = createResponsibilitySchema.safeParse({
      name: 'Team In-Charge',
      scopeType: 'group',
      scopeId: UUID_1,
    });
    expect(validGroup.success).toBe(true);

    const projectWithoutScopeId = createResponsibilitySchema.safeParse({
      name: 'Project Lead',
      scopeType: 'project',
    });
    expect(projectWithoutScopeId.success).toBe(false);

    const validProjectScope = createResponsibilitySchema.safeParse({
      name: 'Project Lead',
      scopeType: 'project',
      scopeId: UUID_1,
    });
    expect(validProjectScope.success).toBe(true);
  });

  it('validates assignment and transfer date ranges', () => {
    const invalidAssign = assignResponsibilitySchema.safeParse({
      membershipId: UUID_1,
      startsAt: '2026-12-10T00:00:00.000Z',
      endsAt: '2026-12-05T00:00:00.000Z',
    });
    expect(invalidAssign.success).toBe(false);

    const validAssign = assignResponsibilitySchema.safeParse({
      membershipId: UUID_1,
      isInCharge: true,
      startsAt: '2026-12-05T00:00:00.000Z',
      endsAt: '2026-12-10T00:00:00.000Z',
    });
    expect(validAssign.success).toBe(true);

    const invalidTransfer = transferResponsibilitySchema.safeParse({
      targetMembershipId: UUID_2,
      startsAt: '2026-12-10T00:00:00.000Z',
      endsAt: '2026-12-10T00:00:00.000Z',
    });
    expect(invalidTransfer.success).toBe(false);
  });
});
