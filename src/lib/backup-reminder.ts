// "Şifreli yedek al" reminder. The phone's own iCloud/Google backup covers a new phone of the same
// kind; moving between iPhone and Android, or deleting the app without a phone backup, leaves only
// the encrypted backup file. So once there is data to lose, the app asks for one now and then.

const DAY = 86_400_000;
/** Not in the first week: the user is still trying the app. */
export const REMINDER_AFTER_DAYS = 7;
/** A backup older than this is stale. */
export const BACKUP_STALE_DAYS = 60;
/** "Sonra" puts the reminder away for this long. */
export const SNOOZE_DAYS = 30;

export function needsBackupReminder(p: {
  hasData: boolean;
  firstOpenAt: string | undefined;
  lastBackupAt: string | undefined;
  snoozedAt: string | undefined;
  now: Date;
}): boolean {
  const since = (iso: string | undefined) => (iso ? (p.now.getTime() - Date.parse(iso)) / DAY : Infinity);
  if (!p.hasData || !p.firstOpenAt || since(p.firstOpenAt) < REMINDER_AFTER_DAYS) return false;
  if (since(p.snoozedAt) < SNOOZE_DAYS) return false;
  return since(p.lastBackupAt) > BACKUP_STALE_DAYS;
}
