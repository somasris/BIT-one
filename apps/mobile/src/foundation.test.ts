import { describe, expect, it } from 'vitest';
import { getMobileFoundationInfo } from './foundation';

describe('@bitone/mobile foundation', () => {
  it('returns BITone and PS Core foundation metadata', () => {
    const info = getMobileFoundationInfo();

    expect(info.appName).toBe('BITone');
    expect(info.workspace).toBe('PS Core');
    expect(info.status).toBe('Mobile Foundation Ready');
  });
});
