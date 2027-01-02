import { BackupCard } from '@/components/backup-card';
import { DataCard } from '@/components/data-card';
import { SettingsScreen } from '@/components/profile/settings-screen';

export default function BackupScreen() {
  return (
    <SettingsScreen title="Yedek ve verilerim">
      <BackupCard />
      <DataCard />
    </SettingsScreen>
  );
}
