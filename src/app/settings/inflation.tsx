import { InflationCard } from '@/components/inflation-card';
import { SettingsScreen } from '@/components/profile/settings-screen';

export default function InflationSettingsScreen() {
  return (
    <SettingsScreen title="Enflasyon ölçüsü">
      <InflationCard />
    </SettingsScreen>
  );
}
