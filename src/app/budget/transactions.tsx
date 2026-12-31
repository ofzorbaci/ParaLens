import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LimitBar } from '@/components/budget/category-row';
import { LimitEditor } from '@/components/budget/limit-editor';
import { TxRow } from '@/components/budget/parts';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Choice, Field, IconButton, Screen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useMasked } from '@/hooks/use-masked';
import { useTheme } from '@/hooks/use-theme';
import { addDays, monthRange, totals } from '@/lib/budget/calc';
import { category as categoryOf } from '@/lib/budget/categories';
import { searchTransactions } from '@/lib/budget/plan';
import type { Transaction, TxType } from '@/lib/budget/types';
import { formatLongDate, formatTL, todayISO } from '@/lib/format';
import { setCategoryLimit, useBudget } from '@/state/budget';
import { useStore } from '@/state/store';

const PAGE = 50;
const TYPES: { value: TxType | 'all'; label: string }[] = [
  { value: 'all', label: 'Hepsi' },
  { value: 'expense', label: 'Gider' },
  { value: 'income', label: 'Gelir' },
  { value: 'transfer', label: 'Transfer' },
];

/** Every transaction, day by day, with search; or one category's, with its monthly limit. */
export default function TransactionsScreen() {
  const theme = useTheme();
  useMasked();
  const params = useLocalSearchParams<{ category?: string }>();
  const accounts = useBudget((s) => s.accounts);
  const txs = useBudget((s) => s.transactions);
  const limits = useBudget((s) => s.prefs.categoryLimits);
  const rates = useStore((s) => s.prices);
  const [query, setQuery] = useState('');
  const [type, setType] = useState<TxType | 'all'>('all');
  const [shown, setShown] = useState(PAGE);
  const today = todayISO();
  const byId = new Map(accounts.map((a) => [a.id, a]));

  const category = params.category ? categoryOf(params.category) : undefined;
  const own = category ? txs.filter((t) => t.type === category.kind && categoryOf(t.categoryId).id === category.id) : txs;
  const found = searchTransactions(own, accounts, query).filter((t) => type === 'all' || t.type === type);
  const days = new Map<string, Transaction[]>();
  for (const t of found.slice(0, shown)) days.set(t.date, [...(days.get(t.date) ?? []), t]);

  const spent = totals(own, monthRange(today.slice(0, 7)), accounts, rates).expense;
  const limit = category && limits?.[category.id];
  const dayName = (d: string) => (d === today ? 'Bugün' : d === addDays(today, -1) ? 'Dün' : formatLongDate(d));

  return (
    <Screen tabs={false}>
      <View style={styles.header}>
        <IconButton
          name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
          label="Geri"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/butce'))}
        />
        <ThemedText style={styles.title}>{category?.name ?? 'İşlemler'}</ThemedText>
      </View>

      {category?.kind === 'expense' && (
        <Card>
          <ThemedText type="small" themeColor="textSecondary">
            Bu ay harcanan
          </ThemedText>
          <ThemedText style={styles.spent}>{formatTL(spent)}</ThemedText>
          {limit ? <LimitBar spent={spent} limit={limit / 100} color={category.color} /> : null}
          <LimitEditor
            label={`${category.name} için aylık limit`}
            set="Aylık limit koy"
            change="Limiti değiştir"
            placeholder="5.000"
            value={limit}
            onSave={(minor) => setCategoryLimit(category.id, minor)}
          />
        </Card>
      )}

      <Field
        label="Ara"
        placeholder={category ? 'Not ya da hesap' : 'Not, kategori ya da hesap'}
        autoCorrect={false}
        value={query}
        onChangeText={(v) => {
          setQuery(v);
          setShown(PAGE);
        }}
      />
      {!category && (
        <Choice
          options={TYPES}
          value={type}
          onChange={(v) => {
            setType(v);
            setShown(PAGE);
          }}
        />
      )}

      {found.length === 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          {own.length === 0 ? 'Henüz işlem yok.' : 'Aramana uyan işlem yok.'}
        </ThemedText>
      )}
      {[...days].map(([date, rows]) => {
        const out = totals(rows, { from: date, to: date }, accounts, rates).expense;
        return (
          <View key={date} style={styles.day}>
            <View style={styles.dayHead}>
              <ThemedText type="smallBold">{dayName(date)}</ThemedText>
              {out > 0 && rows.length > 1 && (
                <ThemedText type="caption" style={{ color: theme.textSecondary }}>
                  −{formatTL(out)}
                </ThemedText>
              )}
            </View>
            <Card style={styles.list}>
              {rows.map((t) => (
                <TxRow key={t.id} t={t} accounts={byId} dated={false} />
              ))}
            </Card>
          </View>
        );
      })}
      {found.length > shown && <Button title="Daha eski işlemler" kind="secondary" onPress={() => setShown(shown + PAGE)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { fontSize: 26, lineHeight: 32, fontWeight: 800, flex: 1 },
  spent: { fontSize: 28, lineHeight: 36, fontWeight: 700 },
  day: { gap: Spacing.two },
  dayHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.one },
  list: { gap: 0, paddingVertical: Spacing.two },
});
