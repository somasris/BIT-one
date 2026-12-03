import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn().mockResolvedValue(null),
  setItemAsync: vi.fn().mockResolvedValue(undefined),
  deleteItemAsync: vi.fn().mockResolvedValue(undefined),
}));

import { mobilePeopleGroupsKeys } from './hooks';

describe('@bitone/mobile people-groups keys', () => {
  it('scopes people and groups query keys by workspaceId for tenant cache isolation', () => {
    expect(mobilePeopleGroupsKeys.peopleList('ws-1', { page: 1 })).toEqual([
      'workspace',
      'ws-1',
      'people',
      'list',
      { page: 1 },
    ]);
    expect(mobilePeopleGroupsKeys.personProfile('ws-1', 'm-1')).toEqual([
      'workspace',
      'ws-1',
      'people',
      'detail',
      'm-1',
    ]);
    expect(mobilePeopleGroupsKeys.groupsList('ws-2', { status: 'active' })).toEqual([
      'workspace',
      'ws-2',
      'groups',
      'list',
      { status: 'active' },
    ]);
    expect(mobilePeopleGroupsKeys.groupDetail('ws-2', 'g-1')).toEqual([
      'workspace',
      'ws-2',
      'groups',
      'detail',
      'g-1',
    ]);
  });
});
