import { describe, expect, it } from 'vitest';

import { cleanSettings } from '../backup-validate';
import { dayWithApp, protection } from '../protection';

const now = new Date('2027-01-02T12:00:00Z');

describe('protection', () => {
  it('starts with nothing in place', () => {
    expect(protection({ now })).toEqual({ lock: false, backup: false, auto: false, done: 0 });
  });

  it('counts what is in place', () => {
    expect(protection({ appLock: true, lastBackupAt: '2026-12-20T12:00:00Z', autoBackupAt: '2027-01-01T12:00:00Z', now }).done).toBe(3);
  });

  it('stops counting an encrypted backup once it is stale', () => {
    expect(protection({ lastBackupAt: '2026-11-03T12:00:00Z', now }).backup).toBe(true);
    expect(protection({ lastBackupAt: '2026-11-02T12:00:00Z', now }).backup).toBe(false);
  });
});

describe('day with the app', () => {
  it('counts from the first launch', () => {
    expect(dayWithApp('2027-01-02T09:00:00Z', now)).toBe(1);
    expect(dayWithApp('2026-12-23T12:00:00Z', now)).toBe(11);
  });

  it('never goes below one', () => {
    expect(dayWithApp(undefined, now)).toBe(1);
    expect(dayWithApp('2027-02-01T09:00:00Z', now)).toBe(1);
  });
});

describe('the saved appearance', () => {
  it('keeps only a known value', () => {
    expect(cleanSettings({ theme: 'dark' }).theme).toBe('dark');
    expect(cleanSettings({ theme: 'neon' }).theme).toBeUndefined();
  });
});
