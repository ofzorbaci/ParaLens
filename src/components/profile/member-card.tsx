import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTasteDaysLeft } from '@/components/premium-gate';
import { ThemedText } from '@/components/themed-text';
import { Icon, Radius } from '@/components/ui';
import { Wordmark } from '@/components/wordmark';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { tuikInflation } from '@/lib/cpi';
import { formatPct, groupThousands, todayISO } from '@/lib/format';
import { tick } from '@/lib/haptics';
import { dayWithApp } from '@/lib/protection';
import { useBudget } from '@/state/budget';
import { useStore } from '@/state/store';

const TURN = { duration: 480, easing: Easing.bezier(0.77, 0, 0.175, 1) };

/** What we know about the user: nothing that could name them, and no amount leaves the phone. */
const KNOWN = [
  ['Adın', 'Sormadık'],
  ['E-postan', 'Sormadık'],
  ['Birikimin', 'Yalnızca bu telefonda'],
  ['Harcamaların', 'Yalnızca bu telefonda'],
] as const;

/** The dial of the logo, drawn large and faint behind the front of the card. */
const TICKS = Array.from({ length: 31 }, (_, i) => {
  const a = Math.PI + (i * Math.PI) / 30;
  const at = (r: number) => `${(100 + r * Math.cos(a)).toFixed(1)},${(100 + r * Math.sin(a)).toFixed(1)}`;
  return `M${at(i % 5 === 0 ? 76 : 84)}L${at(96)}`;
}).join('');

/** A membership card without an account: tap it and the back says what we know about its owner. */
export function MemberCard() {
  const theme = useTheme();
  const still = useReducedMotion();
  const premium = useStore((s) => s.premium);
  const firstOpenAt = useStore((s) => s.meta.firstOpenAt);
  const index = useStore((s) => s.cpi.index);
  const holdings = useStore((s) => s.allHoldings.filter((h) => !h.sample).length);
  const entries = useBudget((s) => s.transactions.length);
  const taste = useTasteDaysLeft();
  const [back, setBack] = useState(false);
  const [height, setHeight] = useState(0);
  const turn = useSharedValue(0);

  const tier = premium.active ? (premium.lifetime ? 'Kurucu Üye' : 'Premium') : taste > 0 ? `${taste} gün her şey açık` : 'Ücretsiz';
  const inflation = tuikInflation(index, (firstOpenAt ?? todayISO()).slice(0, 10), todayISO()).factor - 1;
  const stats = [
    [groupThousands(holdings, 0), 'varlık'],
    [groupThousands(entries, 0), 'bütçe kaydı'],
    ...(inflation > 0 ? [[formatPct(inflation), 'geldiğinden beri enflasyon']] : []),
  ];

  const front = useAnimatedStyle(() => ({
    opacity: turn.get() < 0.5 ? 1 : 0,
    transform: [{ perspective: 1200 }, { rotateY: `${turn.get() * 180}deg` }],
  }));
  const reverse = useAnimatedStyle(() => ({
    opacity: turn.get() < 0.5 ? 0 : 1,
    transform: [{ perspective: 1200 }, { rotateY: `${turn.get() * 180 - 180}deg` }],
  }));

  const flip = () => {
    tick();
    setBack(!back);
    turn.set(still ? (back ? 0 : 1) : withTiming(back ? 0 : 1, TURN));
  };
  // Both sides are as tall as the taller one, also with large text.
  const measure = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setHeight((old) => Math.max(old, h));
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        back ? `Hakkında bildiklerimiz. ${KNOWN.map((k) => k.join(': ')).join('. ')}` : `Üye kartın, ${tier}. ${stats.map((s) => s.join(' ')).join(', ')}`
      }
      accessibilityHint="Kartı çevirir"
      onPress={flip}>
      <Animated.View onLayout={measure} style={[styles.face, { minHeight: height, backgroundColor: theme.hero }, front]}>
        <View pointerEvents="none" style={styles.dial}>
          <Svg width={260} height={130} viewBox="0 0 200 100">
            <Path d={TICKS} stroke={theme.heroTrack} strokeWidth={2.5} strokeLinecap="round" opacity={0.6} />
          </Svg>
        </View>
        <View style={styles.top}>
          <Wordmark size={20} onDark style={styles.flex} />
          <View style={[styles.tier, premium.active ? { backgroundColor: Brand.gold, borderColor: Brand.gold } : { borderColor: theme.heroMuted }]}>
            <ThemedText type="smallBold" style={{ color: premium.active ? Brand.navy : theme.heroText }}>
              {tier}
            </ThemedText>
          </View>
        </View>
        <View>
          <ThemedText type="small" style={{ color: theme.heroMuted }}>
            ParaLens’le
          </ThemedText>
          <ThemedText style={[styles.day, { color: theme.heroText }]}>{groupThousands(dayWithApp(firstOpenAt, new Date()), 0)}. günün</ThemedText>
        </View>
        <View style={styles.stats}>
          {stats.map(([value, label], i) => (
            <View key={label} style={i === 2 && styles.flex}>
              <ThemedText style={[styles.value, { color: theme.heroText }]}>{value}</ThemedText>
              <ThemedText type="caption" style={{ color: theme.heroMuted }}>
                {label}
              </ThemedText>
            </View>
          ))}
        </View>
        <Turn>Hakkında ne biliyoruz?</Turn>
      </Animated.View>

      <Animated.View onLayout={measure} style={[styles.face, styles.back, { minHeight: height, backgroundColor: theme.hero }, reverse]}>
        <ThemedText style={[styles.backTitle, { color: theme.heroText }]}>Hakkında bildiklerimiz</ThemedText>
        <View style={styles.known}>
          {KNOWN.map(([what, answer]) => (
            <View key={what} style={styles.top}>
              <ThemedText type="small" style={[styles.flex, { color: theme.heroMuted }]}>
                {what}
              </ThemedText>
              <ThemedText type="smallBold" style={{ color: theme.heroAccent }}>
                {answer}
              </ThemedText>
            </View>
          ))}
        </View>
        <Turn>Kartı çevir</Turn>
      </Animated.View>
    </Pressable>
  );
}

function Turn({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.turn}>
      <Icon name={{ ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync' }} size={16} color={Brand.gold} />
      <ThemedText type="caption" style={{ color: theme.heroText }}>
        {children}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  face: { borderRadius: Radius.card, padding: Spacing.four, gap: Spacing.three, overflow: 'hidden', justifyContent: 'space-between' },
  back: { position: 'absolute', top: 0, left: 0, right: 0 },
  dial: { position: 'absolute', right: -70, bottom: -10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  tier: { borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
  day: { fontSize: 36, lineHeight: 44, fontWeight: 800 },
  stats: { flexDirection: 'row', gap: Spacing.three },
  value: { fontSize: 20, lineHeight: 26, fontWeight: 700 },
  turn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backTitle: { fontSize: 22, lineHeight: 28, fontWeight: 800 },
  known: { gap: Spacing.two },
});
