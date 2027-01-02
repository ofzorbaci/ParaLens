import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useMasked } from '@/hooks/use-masked';
import { holdingTitle } from '@/components/holding-card';
import { HoldingSource } from '@/components/source-line';
import { RaceBar } from '@/components/return-bars';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Disclaimer, Field, IconButton, Pct, Row, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { accruedGrowth, isTlDeposit } from '@/lib/deposit';
import { formatDate, formatLongDate, formatMoney, formatMonth, formatPct, formatTL, parseAmount, todayISO } from '@/lib/format';
import { priceLookup } from '@/lib/lookup';
import { feedQuote } from '@/lib/securities';
import { analyzeHolding, unitPrice } from '@/lib/returns';
import { CURRENCY_SYMBOL, isLivePriced, isUsdPriced, KIND_LABELS } from '@/lib/types';
import { deleteHolding, saveHolding, useStore } from '@/state/store';

export default function HoldingDetailScreen() {
  useMasked();
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const h = useStore((s) => s.allHoldings.find((x) => x.id === id));
  const settings = useStore((s) => s.calcSettings);
  const index = useStore((s) => s.cpi.index);
  const prices = useStore((s) => s.prices);
  const [price, setPrice] = useState('');
  const [confirming, setConfirming] = useState(false);

  const header = (title: string) => (
    <View style={styles.header}>
      <IconButton name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} label="Geri" onPress={() => router.back()} />
      <ThemedText style={styles.title} numberOfLines={1}>
        {title}
      </ThemedText>
    </View>
  );

  if (!h) {
    return (
      <Screen tabs={false}>
        {header('Varlık')}
        <ThemedText>Bu varlık bulunamadı.</ThemedText>
      </Screen>
    );
  }

  const a = analyzeHolding(h, todayISO(), prices, settings, index);
  // A fund or stock the feed prices needs no hand-entered price.
  const manual = h.kind !== 'deposit' && !isLivePriced(h.kind) && !feedQuote(h);
  const usdKind = isUsdPriced(h.kind);
  const newPrice = parseAmount(price);
  const lookup = priceLookup(h.kind, h.name);
  const accrued = h.kind === 'deposit' ? accruedGrowth(h, todayISO()) : 0;
  const losing = a.real !== undefined && a.real < 0;

  return (
    <Screen tabs={false}>
      {header(holdingTitle(h))}

      <Card style={losing ? { borderColor: theme.negativeBorder } : undefined}>
        <ThemedText type="caption" themeColor="textSecondary">
          {KIND_LABELS[h.kind]} · {formatLongDate(h.buyDate)}
        </ThemedText>
        <View style={styles.big}>
          <Pct ratio={a.real} size={44} />
          <ThemedText themeColor="textSecondary">reel getiri, alıştan beri</ThemedText>
        </View>
        {a.realGain !== undefined && (
          <ThemedText style={{ color: a.realGain >= 0 ? theme.positive : theme.negative, fontWeight: 600 }}>
            {a.realGain >= 0
              ? `Bugünün parasıyla ${formatTL(a.realGain)} gerçek kazanç.`
              : `Bugünün parasıyla ${formatTL(-a.realGain)} alım gücü kaybı.`}
          </ThemedText>
        )}
        {a.nominal !== undefined && <RaceBar nominal={a.nominal} inflation={a.inflation.factor - 1} label="Nominal getiri" />}
        <View style={[styles.divider, { backgroundColor: theme.border }]} />
        <Row label="Yatırdığın" value={formatTL(a.cost)} />
        <Row label="Bugünkü değeri" value={a.value === undefined ? '—' : formatTL(a.value)} strong />
        {accrued > 0 && (
          <Row
            label="İşleyen net faiz (tahmini)"
            value={`+${h.depositCurrency ? formatMoney(h.quantity * accrued, CURRENCY_SYMBOL[h.depositCurrency]) : formatTL(h.unitCost * accrued)}`}
          />
        )}
        {!!a.income && <Row label="Aldığın net temettü" value={formatTL(a.income)} />}
        {a.nominal === undefined && <Row label="Dönem enflasyonu" value={formatPct(a.inflation.factor - 1)} />}
        <Row label="Korunmak için gereken" value={formatTL(a.breakEven)} />
        <Pressable accessibilityRole="link" onPress={() => router.push('/method')}>
          <ThemedText type="small" style={{ color: theme.accent }}>
            Nasıl hesaplandı? ›
          </ThemedText>
        </Pressable>
        {settings.inflationSource === 'tuik' && (
          <ThemedText type="caption" themeColor="textSecondary">
            TÜFE: {formatMonth(a.inflation.fromMonth)} → {formatMonth(a.inflation.toMonth)}
            {a.inflation.complete ? '' : ' (son açıklanan ay)'}
          </ThemedText>
        )}
        {(isLivePriced(h.kind) || !manual) && unitPrice(h, prices) !== undefined && (
          <ThemedText type="caption" themeColor="textSecondary">
            Güncel{' '}
            {h.kind === 'gold'
              ? h.goldType && h.goldType !== 'gram'
                ? 'adet değeri'
                : 'gram fiyatı'
              : isLivePriced(h.kind)
                ? 'kur'
                : 'birim fiyat'}
            :{' '}
            {formatTL(unitPrice(h, prices)!, true)}
          </ThemedText>
        )}
        <HoldingSource holding={h} />
        {h.kind === 'gold' && h.goldType && h.goldType !== 'gram' && (
          <ThemedText type="caption" themeColor="textSecondary">
            İçindeki saf altından hesaplanır; kuyumcu fiyatına işçilik eklenir.
          </ThemedText>
        )}
      </Card>

      {isTlDeposit(h) && h.grossRate !== undefined && (
        <Button
          title="Yenilesem mi? Son dönemde dolar ve altınla kıyasla"
          kind="secondary"
          icon={{ ios: 'arrow.triangle.2.circlepath', android: 'autorenew', web: 'autorenew' }}
          onPress={() => router.push({ pathname: '/renew/[id]', params: { id: h.id } })}
        />
      )}

      {manual && (
        <Card>
          <ThemedText style={styles.cardTitle}>Güncel fiyatı güncelle</ThemedText>
          {(usdKind ? h.currentPriceUsd : h.currentPrice) !== undefined && (
            <ThemedText type="caption" themeColor="textSecondary">
              Şu an {usdKind ? formatMoney(h.currentPriceUsd!, '$', true) : formatTL(h.currentPrice!, true)}
              {h.priceUpdatedAt ? ` · ${formatDate(h.priceUpdatedAt.slice(0, 10))} tarihinde girildi` : ''}
            </ThemedText>
          )}
          {lookup && (
            <Button
              title={`Fiyata bak · ${lookup.site}`}
              kind="secondary"
              icon={{ ios: 'arrow.up.right.square', android: 'open_in_new', web: 'open_in_new' }}
              onPress={() => WebBrowser.openBrowserAsync(lookup.url)}
            />
          )}
          <Pressable accessibilityRole="link" onPress={() => router.push('/prices')}>
            <ThemedText type="small" style={{ color: theme.accent }}>
              Tüm elle girilen fiyatları tek ekranda güncelle ›
            </ThemedText>
          </Pressable>
          <Field label="Birim fiyat" prefix={usdKind ? '$' : '₺'} decimals={6} keyboardType="decimal-pad" value={price} onChangeText={setPrice} />
          <Button
            title="Fiyatı kaydet"
            disabled={!newPrice}
            onPress={() => {
              saveHolding(
                usdKind
                  ? { ...h, currentPriceUsd: newPrice, priceUpdatedAt: new Date().toISOString() }
                  : { ...h, currentPrice: newPrice, priceUpdatedAt: new Date().toISOString() },
              );
              setPrice('');
            }}
          />
        </Card>
      )}

      <View style={styles.actions}>
        <Button title="Düzenle" kind="secondary" onPress={() => router.push({ pathname: '/holding/edit', params: { id: h.id } })} />
        <Button
          title={confirming ? 'Emin misin? Kalıcı olarak sil' : 'Sil'}
          kind="danger"
          onPress={() => {
            if (!confirming) return setConfirming(true);
            deleteHolding(h.id);
            router.back();
          }}
        />
      </View>

      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { fontSize: 24, lineHeight: 30, fontWeight: 800, flex: 1 },
  big: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  divider: { height: 1, marginVertical: Spacing.one },
  cardTitle: { fontSize: 19, lineHeight: 26, fontWeight: 700 },
  actions: { gap: Spacing.two },
});
