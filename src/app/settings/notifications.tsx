import { SettingsScreen } from '@/components/profile/settings-screen';
import { RemindersCard } from '@/components/reminders-card';

export default function NotificationsScreen() {
  return (
    <SettingsScreen title="Bildirimler">
      <RemindersCard />
    </SettingsScreen>
  );
}
