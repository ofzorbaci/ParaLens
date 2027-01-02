import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { GoalsCard } from '@/components/goals-card';
import { InflationCard } from '@/components/inflation-card';
import { PowerSection } from '@/components/power-section';
import { PortfoliosCard } from '@/components/portfolios-card';
import { PremiumGate } from '@/components/premium-gate';
import { PriceAlertsCard } from '@/components/price-alerts-card';
import { RemindersCard } from '@/components/reminders-card';
import { ThemedText } from '@/components/themed-text';
import { TimeMachineCard } from '@/components/tools/time-machine-card';
import { ToolTile } from '@/components/tools/tool-tile';
import { Disclaimer, Screen, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { usePortfolio } from '@/hooks/use-portfolio';
import { basketRate } from '@/lib/basket';
import { isLaunched } from '@/lib/entitlements';
import { formatMonth, formatRate } from '@/lib/format';
import { gradeFor } from '@/lib/karne';
import { useStore } from '@/state/store';

/** Everything the user acts with — time machine, report card, calculators, yardstick, goals, reminders, portfolios. */
export default function ToolsScreen() {
  const hasPortfolios = useStore((s) => (s.settings.portfolios?.length ?? 0) > 0);
  const basket = useStore((s) => s.settings.basket);
  const mine = basket && basketRate(basket);
  const cpiMonth = useStore((s) => s.cpi.index.last);
  const { total } = usePortfolio();
  return (
    <Screen>
      <ScreenHeader eyebrow="Ölç, karşılaştır, takip et" title="Araçlar" />

      <TimeMachineCard />

      <View style={styles.grid}>
        <ToolTile
          icon={{ ios: 'rosette', android: 'workspace_premium', web: 'workspace_premium' }}
          title="TÜFE karnem"
          value={total && gradeFor(total.real).letter}
          note={formatMonth(cpiMonth)}
          onPress={() => router.push('/karne')}
        />
        <ToolTile
          icon={{ ios: 'banknote', android: 'payments', web: 'payments' }}
          title="Maaşım eridi mi?"
          note="Zam yeter mi, gör"
          onPress={() => router.push('/tools/salary')}
        />
        <ToolTile
          icon={{ ios: 'bolt', android: 'bolt', web: 'bolt' }}
          title="Hızlı hesap"
          note="Yatırımın gerçekten kazandırdı mı?"
          onPress={() => router.push('/tools/calculator')}
        />
        <ToolTile
          icon={{ ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }}
          title="Enflasyonum"
          value={mine === undefined ? undefined : formatRate(mine)}
          note={mine !== undefined ? 'Yıllık, kendi sepetin' : '5 soruyla hesapla'}
          onPress={() => router.push('/my-inflation')}
        />
      </View>

      <PowerSection />

      <ThemedText style={styles.section}>Ayarlar ve alarmlar</ThemedText>

      <InflationCard />

      {isLaunched('goals') && (
        <PremiumGate feature="goals" pitch="Reel getirin eksiye düşerse ya da hedefine ulaşınca haber al.">
          <GoalsCard />
        </PremiumGate>
      )}

      <PremiumGate feature="priceAlerts" pitch="Dolar, euro ya da gram altın belirlediğin fiyata gelince haber al.">
        <PriceAlertsCard />
      </PremiumGate>

      <RemindersCard />

      {/* Hidden at launch, but anyone who already made portfolios can still rename or delete them. */}
      {(isLaunched('portfolios') || hasPortfolios) && (
        <PremiumGate feature="portfolios" pitch="Senin, eşinin, çocuğunun birikimini ayrı portföylerde izle.">
          <PortfoliosCard />
        </PremiumGate>
      )}

      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 22, lineHeight: 28, fontWeight: 800, marginTop: Spacing.two },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
