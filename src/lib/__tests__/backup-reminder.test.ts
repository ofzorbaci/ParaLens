import { describe, expect, it } from 'vitest';

import { needsBackupReminder } from '../backup-reminder';

const now = new Date('2026-12-03T10:00:00Z');
const base = { hasData: true, firstOpenAt: '2026-11-01T10:00:00Z', lastBackupAt: undefined, snoozedAt: undefined, now };

describe('encrypted backup reminder', () => {
  it('asks once there is data, after the first week, with no backup', () => {
    expect(needsBackupReminder(base)).toBe(true);
  });

  it('stays quiet in the first week, without data, or after a recent backup', () => {
    expect(needsBackupReminder({ ...base, firstOpenAt: '2026-11-30T10:00:00Z' })).toBe(false);
    expect(needsBackupReminder({ ...base, hasData: false })).toBe(false);
    expect(needsBackupReminder({ ...base, lastBackupAt: '2026-11-20T10:00:00Z' })).toBe(false);
  });

  it('asks again when the backup is over 60 days old, and honours "Sonra" for 30 days', () => {
    expect(needsBackupReminder({ ...base, firstOpenAt: '2026-01-01T10:00:00Z', lastBackupAt: '2026-09-01T10:00:00Z' })).toBe(true);
    expect(needsBackupReminder({ ...base, snoozedAt: '2026-11-20T10:00:00Z' })).toBe(false);
    expect(needsBackupReminder({ ...base, snoozedAt: '2026-10-01T10:00:00Z' })).toBe(true);
  });
});
