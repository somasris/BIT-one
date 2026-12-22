import { describe, expect, it } from 'vitest';
import { availabilityAccessPolicy } from './availability-access.policy.js';

describe('availabilityAccessPolicy', () => {
  it('allows viewing own availability without availability:read', () => {
    expect(() =>
      availabilityAccessPolicy.assertCanViewMemberAvailability(true, 'm1', 'm1', false),
    ).not.toThrow();
  });

  it('blocks viewing other member availability without availability:read', () => {
    expect(() =>
      availabilityAccessPolicy.assertCanViewMemberAvailability(true, 'm2', 'm1', false),
    ).toThrow(/availability:read/i);
  });

  it('redacts private reasons for other members but not for owner', () => {
    expect(availabilityAccessPolicy.shouldRedactReason('m2', 'm1', true)).toBe(true);
    expect(availabilityAccessPolicy.shouldRedactReason('m2', 'm1', false)).toBe(false);
    expect(availabilityAccessPolicy.shouldRedactReason('m1', 'm1', true)).toBe(false);
  });

  it('blocks modifying another member exception with 404', () => {
    expect(() =>
      availabilityAccessPolicy.assertCanModifyException({ membershipId: 'm2' }, 'm1', true),
    ).toThrow(/not found/i);
  });
});
