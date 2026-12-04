import { describe, expect, it } from 'vitest';
import {
  PERMISSION_REGISTRY_MAP,
  SYSTEM_ROLE_DEFINITIONS,
  addProjectMemberSchema,
  createProjectSchema,
  createResponsibilitySchema,
  listProjectsQuerySchema,
  normalizeProjectSlug,
  transferProjectOwnershipSchema,
  updateProjectSchema,
} from './index.js';

describe('Project shared contracts', () => {
  it('registers project:manage_members in PERMISSION_REGISTRY and admin/owner roles', () => {
    const perm = PERMISSION_REGISTRY_MAP.get('project:manage_members');
    expect(perm).toBeDefined();
    expect(perm?.scopeTypes).toEqual(['workspace', 'project']);

    const owner = SYSTEM_ROLE_DEFINITIONS.find((r) => r.key === 'workspace_owner');
    const admin = SYSTEM_ROLE_DEFINITIONS.find((r) => r.key === 'workspace_admin');
    const member = SYSTEM_ROLE_DEFINITIONS.find((r) => r.key === 'workspace_member');

    expect(owner?.permissions).toContain('project:manage_members');
    expect(admin?.permissions).toContain('project:manage_members');
    expect(member?.permissions).not.toContain('project:manage_members');
  });

  it('normalizes project slugs cleanly', () => {
    expect(normalizeProjectSlug('Q4 Platform Launch!')).toBe('q4-platform-launch');
    expect(normalizeProjectSlug('  A  ')).toBe('project');
  });

  it('validates createProjectSchema defaults and date ordering', () => {
    const valid = createProjectSchema.parse({
      name: 'Core Migration',
      startDate: '2026-12-01',
      targetDate: '2026-12-31',
    });
    expect(valid.visibility).toBe('public');
    expect(valid.status).toBe('active');

    const invalidDates = createProjectSchema.safeParse({
      name: 'Core Migration',
      startDate: '2026-12-31',
      targetDate: '2026-12-01',
    });
    expect(invalidDates.success).toBe(false);
  });

  it('requires at least one field in updateProjectSchema and validates date range', () => {
    expect(updateProjectSchema.safeParse({}).success).toBe(false);
    expect(
      updateProjectSchema.safeParse({
        status: 'completed',
      }).success,
    ).toBe(true);
    expect(
      updateProjectSchema.safeParse({
        startDate: '2026-12-15',
        targetDate: '2026-12-10',
      }).success,
    ).toBe(false);
  });

  it('validates listProjectsQuerySchema, addProjectMemberSchema, and transferProjectOwnershipSchema', () => {
    const query = listProjectsQuerySchema.parse({});
    expect(query.archived).toBe('active');
    expect(query.membership).toBe('all');

    const member = addProjectMemberSchema.parse({
      membershipId: '11111111-1111-4111-8111-111111111111',
    });
    expect(member.role).toBe('member');

    expect(
      transferProjectOwnershipSchema.safeParse({
        ownerMembershipId: '11111111-1111-4111-8111-111111111111',
      }).success,
    ).toBe(true);
  });

  it('supports project scope in createResponsibilitySchema and requires scopeId', () => {
    expect(
      createResponsibilitySchema.safeParse({
        name: 'Release Lead',
        scopeType: 'project',
      }).success,
    ).toBe(false);

    expect(
      createResponsibilitySchema.safeParse({
        name: 'Release Lead',
        scopeType: 'project',
        scopeId: '11111111-1111-4111-8111-111111111111',
      }).success,
    ).toBe(true);
  });
});
