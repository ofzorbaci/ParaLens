import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { openPaywall, useUnlocked } from '@/components/premium-gate';
import { RaceBar } from '@/components/return-bars';
import { HoldingSource } from '@/components/source-line';
import { ThemedText } from '@/components/themed-text';
import { Card, Pct } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useMasked } from '@/hooks/use-masked';
import { useTheme } from '@/hooks/use-theme';
import { accruedGrowth, defaultWithholding, depositGrowth, depositValue } from '@/lib/deposit';
import { formatDate, formatRate, formatTL, formatQty, todayISO } from '@/lib/format';
import { usdReal } from '@/lib/usd-real';
import { priceAgeDays } from '@/lib/lookup';
import { feedQuote } from '@/lib/securities';
import { enteredLabel, STALE_DAYS } from '@/lib/stale';
import { nextMaturity } from '@/lib/renew';
import type { HoldingAnalysis } from '@/lib/returns';
import { CURRENCY_SYMBOL, isLivePriced, isUsdPriced, KIND_LABELS, type Holding } from '@/lib/types';
import { useStore } from '@/state/store';

/** Quantities are money too (dollars, grams, shares), so they hide with the amounts. */
const qty = { format: (n: number) => formatQty(n, 2) };


/** "Gram altın · 20 gr", "Dolar · $2.000" */
export function holdingTitle(h: Holding): string {
  const base = h.name || KIND_LABELS[h.kind];
  switch (h.kind) {
    case 'gold':
      return `${base} · ${qty.format(h.quantity)} ${(h.goldType ?? 'gram') === 'gram' ? 'gr' : 'adet'}`;
    case 'usd':
      return `${base} · $${qty.format(h.quantity)}`;
    case 'eur':
      return `${base} · €${qty.format(h.quantity)}`;
    case 'gbp':
      return `${base} · £${qty.format(h.quantity)}`;
    case 'deposit':
      return h.depositCurrency ? `${base} · ${CURRENCY_SYMBOL[h.depositCurrency]}${qty.format(h.quantity)}` : base;
    case 'stock':
    case 'fund':
    case 'usStock':
    case 'etf':
      return `${base} · ${qty.format(h.quantity)} adet`;
    case 'crypto':
      return `${base} · ${formatQty(h.quantity, 8)}`;
    default:
      return base;
  }
}

export function HoldingCard({ holding: h, analysis: a }: { holding: Holding; analysis: HoldingAnalysis }) {
  const theme = useTheme();
  useMasked();
  const losing = a.real !== undefined && a.real < 0;
  const maturity = nextMaturity(h, todayISO());
  const accrued = h.kind === 'deposit' ? accruedGrowth(h, todayISO()) : 0;
  // Funds and stocks the feed prices need no hand-entered price, so no age warning either.
  const age = h.kind !== 'deposit' && !isLivePriced(h.kind) && !feedQuote(h) ? priceAgeDays(h, new Date()) : undefined;
  const prices = useStore((s) => s.prices);
  const feed = useStore((s) => s.feed);
  const dollarBased = h.kind === 'usd' || h.kind === 'eur' || h.kind === 'gbp' || h.kind === 'gold' || isUsdPriced(h.kind);
  const usdOpen = useUnlocked('usdReal');
  const usd = dollarBased && usdOpen ? usdReal(h, a, prices, feed) : undefined;

  return (
    <Link href={{ pathname: '/holding/[id]', params: { id: h.id } }} asChild>
      <Pressable accessibilityRole="button">
        <Card style={losing ? { borderColor: theme.negativeBorder } : undefined}>
          <View style={styles.head}>
            <View style={styles.flex}>
              <ThemedText style={styles.name} numberOfLines={1}>
                {holdingTitle(h)}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {formatTL(a.cost)} → {a.value === undefined ? 'fiyat bekleniyor' : formatTL(a.value)}
              </ThemedText>
            </View>
            <View style={styles.score}>
              <Pct ratio={a.real} size={26} />
              <ThemedText type="caption" themeColor="textSecondary">
                alıştan beri
              </ThemedText>
            </View>
          </View>
          {a.nominal !== undefined && (
            <RaceBar
              nominal={a.nominal}
              inflation={a.inflation.factor - 1}
              label={h.kind === 'deposit' && h.grossRate !== undefined ? 'Net getiri' : 'TL getiri'}
            />
          )}
          {losing && (
            <ThemedText type="small" style={{ color: theme.negative }}>
              {a.nominal !== undefined && a.nominal > 0 ? 'Kâr görünüyor ama alım gücün azaldı.' : 'Alım gücün azaldı.'}
            </ThemedText>
          )}
          {a.value === undefined && (
            <ThemedText type="small" themeColor="textSecondary">
              Güncel fiyatı girmek için dokun.
            </ThemedText>
          )}
          <HoldingSource holding={h} />
          {age !== undefined && h.priceUpdatedAt && (
            <ThemedText type="caption" style={age >= STALE_DAYS ? { color: theme.negative } : undefined} themeColor="textSecondary">
              Fiyat: {enteredLabel(h, new Date())}
              {age >= STALE_DAYS ? ', güncellemek için dokun' : ''}
            </ThemedText>
          )}
          {dollarBased &&
            (usdOpen ? (
              usd !== undefined && (
                <View style={styles.usdRow}>
                  <ThemedText type="caption" themeColor="textSecondary" style={styles.flex}>
                    Dolar bazında reel (ABD enflasyonuyla)
                  </ThemedText>
                  <Pct ratio={usd} size={15} />
                </View>
              )
            ) : (
              <Pressable accessibilityRole="button" onPress={() => openPaywall('usdReal')} hitSlop={6}>
                <ThemedText type="small" style={{ color: theme.accent }}>
                  🔒 Dolar bazında reel getiri · Premium
                </ThemedText>
              </Pressable>
            ))}
          {h.kind === 'deposit' && h.grossRate !== undefined && (
            <ThemedText type="caption" themeColor="textSecondary">
              {h.termDays} gün vade · brüt {formatRate(h.grossRate)} · %{String(h.withholding ?? defaultWithholding(h.termDays ?? 32, h.depositCurrency)).replace('.', ',')} stopaj
            </ThemedText>
          )}
          {accrued > 0 && (
            <ThemedText type="small">
              İşleyen net faiz (tahmini): +
              {h.depositCurrency ? `${CURRENCY_SYMBOL[h.depositCurrency]}${qty.format(h.quantity * accrued)}` : formatTL(h.unitCost * accrued)}
            </ThemedText>
          )}
          {/* The card shows what the bank shows; the coming interest is the value at the next maturity. */}
          {h.kind === 'deposit' && h.grossRate !== undefined && maturity && (
            <ThemedText type="small" style={{ color: theme.accent }}>
              Vade sonunda ({formatDate(maturity)}):{' '}
              {h.depositCurrency
                ? `${CURRENCY_SYMBOL[h.depositCurrency]}${qty.format(h.quantity * depositGrowth(h, maturity))}`
                : formatTL(depositValue(h, maturity))}
            </ThemedText>
          )}
        </Card>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  score: { alignItems: 'flex-end' },
  name: { fontSize: 20, lineHeight: 27, fontWeight: 700 },
  usdRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
