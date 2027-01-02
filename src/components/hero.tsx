import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Dial } from '@/components/dial';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useMasked } from '@/hooks/use-masked';
import { useTheme } from '@/hooks/use-theme';
import { formatPct, formatRate, formatTL } from '@/lib/format';
import { gaugeRange } from '@/lib/gauge';
import { tick } from '@/lib/haptics';
import type { PortfolioAnalysis } from '@/lib/returns';
import { STALE_DAYS } from '@/lib/stale';

function verdict(real: number): string {
  if (real >= 0.05) return 'Enflasyonun açık ara önündesin.';
  if (real >= 0) return 'Enflasyonun kıl payı önündesin.';
  if (real > -0.05) return 'Enflasyonun az gerisindesin.';
  return 'Enflasyon birikimini eritiyor.';
}

/**
 * Navy headline card, the lens itself: the dial shows the real return against inflation, and the
 * switch under it shows what the account claims before inflation is taken off.
 */
export function HeroCard({
  total,
  inflationLabel,
  own,
  onOwnPress,
  stale = 0,
  count,
}: {
  total: PortfolioAnalysis;
  inflationLabel: string;
  /** how many holdings the figures cover */
  count: number;
  /** the same portfolio against the user's own inflation */
  own?: { rate: number; real: number };
  onOwnPress?: () => void;
  /** hand-entered prices a week old or more */
  stale?: number;
}) {
  const theme = useTheme();
  const gain = total.realGain;
  const [real, setReal] = useState(true);
  const look = (toReal: boolean) => {
    if (toReal === real) return;
    tick();
    setReal(toReal);
  };
  // Where the user's own inflation sits when TÜFE is the top: right of it when theirs is higher.
  const mark = own && own.real > -1 ? (1 + total.real) / (1 + own.real) - 1 : undefined;
  useMasked();
  return (
    <View style={[styles.card, { backgroundColor: theme.hero }]}>
      <Dial
        value={real ? total.real : total.nominal}
        from={total.nominal}
        range={gaugeRange([total.nominal, total.real, mark ?? 0])}
        zeroLabel={real ? inflationLabel : 'Başlangıç'}
        mark={real ? mark : undefined}
      />
      <View style={styles.reading} accessibilityLiveRegion="polite">
        <ThemedText style={[styles.big, { color: theme.heroText }]} maxFontSizeMultiplier={1.3}>{formatPct(real ? total.real : total.nominal)}</ThemedText>
        <ThemedText style={[styles.verdict, { color: theme.heroText }]}>
          {real ? verdict(total.real) : 'Enflasyon düşülmeden.'}
        </ThemedText>
        {/* Both keep their place while hidden, so the switch below does not move under the finger. */}
        {own ? (
          <Pressable
            accessibilityRole={onOwnPress ? 'button' : undefined}
            disabled={!onOwnPress || !real}
            onPress={onOwnPress}
            hitSlop={6}
            style={[styles.own, { opacity: real ? 1 : 0 }]}>
            <View style={[styles.ring, { borderColor: theme.heroText }]} />
            <ThemedText style={[styles.ownText, { color: theme.heroText }]}>
              Senin enflasyonunun {formatPct(Math.abs(own.real), false)}{' '}
              {own.real >= 0 ? 'önünde' : 'gerisinde'}
              {onOwnPress ? '  ›' : ''}
            </ThemedText>
          </Pressable>
        ) : total.nominal > 0 && total.real < 0 ? (
          <ThemedText type="small" style={{ color: theme.heroMuted, textAlign: 'center', opacity: real ? 1 : 0 }}>
            Kâr görünüyor ama alım gücün azaldı.
          </ThemedText>
        ) : null}
      </View>
      <View style={[styles.lens, { backgroundColor: theme.heroTrack }]} accessibilityRole="radiogroup">
        <LensOption label="Görünen" on={!real} onPress={() => look(false)} />
        <LensOption label="Gerçek" on={real} onPress={() => look(true)} />
      </View>
      {stale > 0 && (
        <Pressable accessibilityRole="button" onPress={() => router.push('/prices')} hitSlop={6}>
          <ThemedText type="caption" style={{ color: theme.heroNegative }}>
            ⚠ {stale} varlığın fiyatı {STALE_DAYS} günden eski · Güncelle ›
          </ThemedText>
        </Pressable>
      )}
      <View style={styles.stats}>
        <Stat label="Nominal" value={formatPct(total.nominal, false)} />
        <Stat label={inflationLabel} value={formatPct(total.inflation, false)} />
        <Stat label="Alım gücü" value={`${gain >= 0 ? '+' : '−'}${formatTL(Math.abs(gain))}`} />
      </View>
      <View style={styles.foot}>
        <ThemedText type="caption" style={{ color: theme.heroMuted }}>
          Alışından bugüne · {count} varlık
          {own ? `\nSenin enflasyonun yılda ${formatRate(own.rate)}` : ''}
        </ThemedText>
        <Pressable accessibilityRole="link" onPress={() => router.push('/method')} hitSlop={8}>
          <ThemedText type="caption" style={{ color: theme.heroAccent }}>
            Nasıl hesaplandı? ›
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

function LensOption({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={[styles.option, on && { backgroundColor: theme.heroText }]}>
      <ThemedText style={[styles.optionText, { color: on ? Brand.navy : theme.heroText }]}>{label}</ThemedText>
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.stat}>
      <ThemedText type="small" style={{ color: theme.heroMuted }}>
        {label}
      </ThemedText>
      <ThemedText style={[styles.statValue, { color: theme.heroText }]} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 28, padding: 24, gap: Spacing.two },
  // Sits in the opening at the bottom of the dial.
  reading: { alignItems: 'center', marginTop: -40, gap: Spacing.one },
  big: { fontSize: 46, lineHeight: 58, fontWeight: 800, letterSpacing: -1 },
  verdict: { fontSize: 17, lineHeight: 24, fontWeight: 600, textAlign: 'center' },
  own: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  ring: { width: 14, height: 14, borderRadius: 7, borderWidth: 3 },
  ownText: { fontSize: 15, lineHeight: 21, fontWeight: 600, flexShrink: 1 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: Spacing.two },
  lens: { flexDirection: 'row', borderRadius: 14, padding: 4, marginVertical: Spacing.two },
  option: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  optionText: { fontSize: 15, lineHeight: 20, fontWeight: 700 },
  stats: { flexDirection: 'row', gap: Spacing.two },
  stat: { flex: 1, gap: 2 },
  statValue: { fontSize: 18, lineHeight: 24, fontWeight: 700 },
});
