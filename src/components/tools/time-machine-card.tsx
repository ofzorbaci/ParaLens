import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { DotGrid } from '@/components/tools/dot-grid';
import { TimeRuler, type RulerHandle } from '@/components/tools/time-ruler';
import { IconButton, Radius } from '@/components/ui';
import { Wordmark } from '@/components/wordmark';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatMoneyInput, formatMonth, formatRate, groupThousands, parseAmount } from '@/lib/format';
import { shareViewImage } from '@/lib/share-image';
import { FUTURE_MONTHS, stepOfYear, timeStop, todayStep } from '@/lib/time-machine';
import { useStore } from '@/state/store';

// An example amount, not the user's money: "tutarları gizle" does not cover it.
const lira = (n: number) => `₺${groupThousands(n, n < 10 ? 2 : 0)}`;

/** Slide through time: what an amount from then costs today, or what today's will cost later. */
export function TimeMachineCard() {
  const theme = useTheme();
  const index = useStore((s) => s.cpi.index);
  const yoy = useStore((s) => s.cpi.rows[s.cpi.rows.length - 1].yoy);
  const expected = useStore((s) => s.feed.expectations.next12m);
  const ruler = useRef<RulerHandle>(null);
  const picture = useRef<ComponentRef<typeof View>>(null);
  const [step, setStep] = useState(0);
  const [text, setText] = useState('100');
  const [source, setSource] = useState<'market' | 'now' | 'household'>('market');
  const [status, setStatus] = useState<string>();

  const rates = [
    { key: 'market', label: 'Piyasa', rate: expected.market },
    { key: 'now', label: 'Bugünkü', rate: yoy },
    { key: 'household', label: 'Halk', rate: expected.household },
  ] as const;
  const rate = rates.find((r) => r.key === source)?.rate ?? yoy;
  const today = todayStep(index);
  const stop = timeStop(index, step, rate);
  const amount = parseAmount(text) || 100;
  const future = stop.when === 'future';
  const left = Math.round(stop.left);

  const share = async () => {
    try {
      setStatus((await shareViewImage(picture, 'Zaman makinesi')) ? undefined : 'Paylaşım bu cihazda kullanılamıyor.');
    } catch {
      setStatus('Görsel oluşturulamadı. Tekrar dene.');
    }
  };

  const jumps = [
    ...[2005, 2010, 2015, 2020].map((y) => ({ label: String(y), to: stepOfYear(index, y) })),
    { label: '+5 yıl', to: today + 60 },
  ];

  return (
    <View style={[styles.panel, { backgroundColor: theme.hero }]}>
      <View ref={picture} collapsable={false} style={[styles.picture, { backgroundColor: theme.hero }]}>
        <Wordmark size={16} onDark />
        <ThemedText style={[styles.when, { color: future ? theme.heroNegative : theme.heroText }]}>{stop.label}</ThemedText>
        <View>
          <ThemedText type="small" style={{ color: theme.heroMuted }}>
            {stop.when === 'today' ? 'Zamanda gezmek için çubuğu kaydır' : future ? `Bugün ${lira(amount)} tutan alışveriş o gün` : `O gün ${lira(amount)} tutan alışveriş bugün`}
          </ThemedText>
          <ThemedText numberOfLines={1} adjustsFontSizeToFit style={[styles.amount, { color: theme.heroText }]}>
            {lira(amount * stop.factor)}
          </ThemedText>
        </View>
        <DotGrid left={stop.left} />
        <ThemedText type="smallBold" style={[styles.left, { color: theme.heroText }]}>
          {stop.when === 'today' ? 'Bugün 100 liranın hepsi yerinde.' : `Kenarda bekleyen 100 liranın alım gücünden ${left} lira ${future ? 'kalır' : 'kaldı'}.`}
        </ThemedText>
        <ThemedText type="caption" style={{ color: theme.heroMuted }}>
          {future ? `Yıllık enflasyon ${formatRate(rate)} olursa. Tahmin değil, hesap.` : `TÜİK TÜFE, ${formatMonth(index.last)} verisi.`}
        </ThemedText>
      </View>

      <TimeRuler
        ref={ruler}
        firstYear={Number(index.first.slice(0, 4))}
        today={today}
        steps={today + FUTURE_MONTHS + 1}
        start={stepOfYear(index, 2015)}
        step={step}
        label={stop.label}
        onStep={setStep}
      />

      <View style={styles.pad}>
        <View style={styles.chips}>
          {jumps.map((j) => (
            <Chip key={j.label} label={j.label} on={step === j.to} onPress={() => ruler.current?.goTo(j.to)} />
          ))}
        </View>
        {future && (
          <View style={styles.chips} accessibilityRole="radiogroup">
            {rates.map((r) => (
              <Chip key={r.key} label={formatRate(r.rate)} note={r.label} on={source === r.key} onPress={() => setSource(r.key)} />
            ))}
          </View>
        )}
        <View style={styles.foot}>
          <View style={[styles.input, { borderColor: theme.heroTrack }]}>
            <ThemedText type="small" style={{ color: theme.heroMuted }}>
              Tutar ₺
            </ThemedText>
            <TextInput
              accessibilityLabel="Tutar (₺)"
              keyboardType="number-pad"
              maxLength={13}
              selectTextOnFocus
              value={text}
              onChangeText={(t) => setText(formatMoneyInput(t, true, 0))}
              style={[styles.inputText, { color: theme.heroText }]}
            />
          </View>
          <IconButton name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }} label="Görseli paylaş" onPress={() => void share()} />
        </View>
        {status && (
          <ThemedText type="caption" style={{ color: theme.heroNegative }}>
            {status}
          </ThemedText>
        )}
      </View>
    </View>
  );
}

function Chip({ label, note, on, onPress }: { label: string; note?: string; on: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      hitSlop={6}
      onPress={onPress}
      style={[styles.chip, { borderColor: on ? theme.heroText : theme.heroTrack, backgroundColor: on ? theme.heroText : 'transparent' }]}>
      {note && (
        <ThemedText type="caption" style={{ color: on ? theme.hero : theme.heroMuted }}>
          {note}
        </ThemedText>
      )}
      <ThemedText type="smallBold" numberOfLines={1} style={{ color: on ? theme.hero : theme.heroText }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: Radius.card, overflow: 'hidden', paddingBottom: Spacing.four, gap: Spacing.three },
  picture: { padding: Spacing.four, paddingBottom: Spacing.two, gap: Spacing.two },
  pad: { paddingHorizontal: Spacing.four, gap: Spacing.three },
  when: { fontSize: 28, lineHeight: 36, fontWeight: 800 },
  amount: { fontSize: 48, lineHeight: 58, fontWeight: 700, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  /** two lines kept free, so the ruler does not move while the sentence changes */
  left: { minHeight: 40 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, alignItems: 'center', borderWidth: 1, borderRadius: Radius.inner, paddingVertical: 8 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.one, borderWidth: 1, borderRadius: Radius.inner, paddingHorizontal: Spacing.three },
  inputText: { flex: 1, minWidth: 0, paddingVertical: 12, fontSize: 17, fontFamily: BrandFonts[700] },
});
