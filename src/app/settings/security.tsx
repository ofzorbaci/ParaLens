import { SettingsScreen } from '@/components/profile/settings-screen';
import { SecurityCard } from '@/components/security-card';

export default function SecurityScreen() {
  return (
    <SettingsScreen title="Güvenlik">
      <SecurityCard />
    </SettingsScreen>
  );
}
