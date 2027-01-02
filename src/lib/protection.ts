// "Koruma durumun" on the Profil tab: the three things that keep the records on this phone safe.

import { BACKUP_STALE_DAYS } from './backup-reminder';

export type Protection = { lock: boolean; backup: boolean; auto: boolean; done: number };

const DAY = 86_400_000;

/** An encrypted backup counts while it is fresh, by the same rule as the reminder to renew it. */
export function protection(p: { appLock?: boolean; lastBackupAt?: string; autoBackupAt?: string; now: Date }): Protection {
  const lock = !!p.appLock;
  const backup = !!p.lastBackupAt && (p.now.getTime() - Date.parse(p.lastBackupAt)) / DAY <= BACKUP_STALE_DAYS;
  const auto = !!p.autoBackupAt;
  return { lock, backup, auto, done: [lock, backup, auto].filter(Boolean).length };
}

/** "ParaLens'le 1. günün": the day of the first launch is day 1; a clock set back never goes below it. */
export function dayWithApp(firstOpenAt: string | undefined, now: Date): number {
  const start = firstOpenAt ? Date.parse(firstOpenAt) : NaN;
  return Number.isFinite(start) ? Math.max(1, Math.floor((now.getTime() - start) / DAY) + 1) : 1;
}
