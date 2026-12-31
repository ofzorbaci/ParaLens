import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryRow } from '@/components/budget/category-row';
import { LimitEditor } from '@/components/budget/limit-editor';
import { MonthHero } from '@/components/budget/month-hero';
import { PaceCard } from '@/components/budget/pace-card';
import { Badge, money, TxRow } from '@/components/budget/parts';
import { PersonalInflationCard } from '@/components/budget/personal-inflation-card';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, IconButton, Screen, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useMasked } from '@/hooks/use-masked';
import { useTheme } from '@/hooks/use-theme';
import { accountBalance, addDays, byCategory, monthRange, totalBalance, totals, weekRange } from '@/lib/budget/calc';
import { category } from '@/lib/budget/categories';
import { monthLeft, pace, paceGap } from '@/lib/budget/plan';
import { occurrences } from '@/lib/budget/planned';
import { ACCOUNT_TYPES, type Account } from '@/lib/budget/types';
import { formatDate, formatLongDate, formatTL, todayISO } from '@/lib/format';
import { ensureDefaultAccount, payPlanned, setBudgetPrefs, useBudget } from '@/state/budget';
import { useStore } from '@/state/store';

/** Day-to-day money: what is left of the month, how it is going, where it went, bills due. */
export default function BudgetScreen() {
  const theme = useTheme();
  useMasked();
  const accounts = useBudget((s) => s.accounts);
  const txs = useBudget((s) => s.transactions);
  const planned = useBudget((s) => s.planned);
  const prefs = useBudget((s) => s.prefs);
  const ready = useBudget((s) => s.ready);
  const rates = useStore((s) => s.prices);
  const [payError, setPayError] = useState(false);
  const today = todayISO();
  const byId = new Map(accounts.map((a) => [a.id, a]));

  const { total, missing } = totalBalance(accounts, txs, rates);
  const month = totals(txs, monthRange(today.slice(0, 7)), accounts, rates);
  const week = totals(txs, weekRange(today), accounts, rates);
  const plan = monthLeft({ txs, planned, accounts, rates, today, monthlyBudget: prefs.monthlyBudget });
  // The four biggest, and every category with a limit, spent from or not.
  const limits = prefs.categoryLimits ?? {};
  const spending = byCategory(txs, monthRange(today.slice(0, 7)), accounts, rates);
  const rows = [
    ...spending.filter((r, i) => i < 4 || limits[r.id]),
    ...Object.keys(limits)
      .filter((id) => !spending.some((r) => r.id === id))
      .map((id) => ({ ...category(id), label: category(id).name, amount: 0, share: 0 })),
  ];
  const recent = [...txs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  // Overdue and the next seven days.
  const due = planned
    .flatMap((p) => occurrences(p, '2000-01-01', addDays(today, 7), 1).map((date) => ({ p, date })))
    .sort((a, b) => a.date.localeCompare(b.date));
  const empty = ready && txs.length === 0 && planned.length === 0;

  const add = (type?: 'income') => {
    ensureDefaultAccount();
    router.push({ pathname: '/budget/transaction', params: type ? { type } : {} });
  };

  return (
    <Screen>
      <ScreenHeader
        eyebrow={formatLongDate(today)}
        title="Bütçe"
        right={<IconButton name={{ ios: 'plus', android: 'add', web: 'add' }} label="İşlem ekle" onPress={() => add()} />}
      />

      {empty ? (
        <Card>
          <ThemedText style={styles.cardTitle}>Paran nereye gidiyor?</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Harcama, gelir ve ödemelerini yaz; bu ayın dağılımını görelim.
          </ThemedText>
          <Button title="İlk harcamanı ekle" onPress={() => add()} />
          <Button title="Gelir ekle" kind="secondary" onPress={() => add('income')} />
          <Button title="Fatura ya da üyelik planla" kind="secondary" onPress={() => router.push('/budget/payment')} />
          <Button title="Banka ya da kart ekstresi içe aktar" kind="secondary" onPress={() => router.push('/budget/statement')} />
        </Card>
      ) : (
        <>
          <MonthHero plan={plan} month={month} total={total} missing={missing} />

          <View style={styles.pair}>
            <View style={styles.flex}>
              <Button title="Gider ekle" onPress={() => add()} />
            </View>
            <View style={styles.flex}>
              <Button title="Gelir ekle" kind="secondary" onPress={() => add('income')} />
            </View>
          </View>

          <PaceCard pace={pace(txs, accounts, rates, today)} gap={paceGap(txs, accounts, rates, today)} today={today} monthlyBudget={prefs.monthlyBudget} />

          <Card>
            <View style={styles.head}>
              <ThemedText style={styles.cardTitle}>Bu ay nereye gitti?</ThemedText>
              <Link label="Analizler" onPress={() => router.push('/budget/analysis')} />
            </View>
            {rows.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                Bu ay henüz harcama yok.
              </ThemedText>
            ) : (
              rows.map((r) => <CategoryRow key={r.id} row={r} limit={limits[r.id] && limits[r.id] / 100} />)
            )}
            {rows.length > 0 && Object.keys(limits).length === 0 && (
              <ThemedText type="caption" themeColor="textSecondary">
                Limit koymak için bir kategoriye dokun.
              </ThemedText>
            )}
          </Card>

          <Card>
            <View style={styles.head}>
              <ThemedText style={styles.cardTitle}>Yaklaşan ödemeler</ThemedText>
              <Link label="Tümü" onPress={() => router.push('/budget/payments')} />
            </View>
            {due.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                Önümüzdeki 7 günde ödeme yok.
              </ThemedText>
            ) : (
              due.slice(0, 5).map(({ p, date }) => (
                <View key={`${p.id}${date}`} style={styles.dueRow}>
                  <View style={styles.flex}>
                    <ThemedText style={styles.rowTitle} numberOfLines={1}>
                      {p.name}
                    </ThemedText>
                    <ThemedText type="caption" style={{ color: date < today ? theme.negative : theme.textSecondary }}>
                      {date < today ? `Gecikti · ${formatDate(date)}` : date === today ? 'Bugün' : formatDate(date)} · {money(p.amount, p.currency)}
                    </ThemedText>
                  </View>
                  <Button
                    title="Öde"
                    kind="secondary"
                    compact
                    onPress={() => setPayError(!payPlanned(p.id, today, rates))}
                  />
                </View>
              ))
            )}
            {payError && (
              <ThemedText type="small" style={{ color: theme.negative }}>
                Kur henüz alınamadı. Bağlanınca tekrar dene.
              </ThemedText>
            )}
            <Button title="Ödeme planla" kind="secondary" compact onPress={() => router.push('/budget/payment')} />
          </Card>

          <Card>
            <View style={styles.head}>
              <ThemedText style={styles.cardTitle}>Son işlemler</ThemedText>
              <Link label="Tümü" onPress={() => router.push('/budget/transactions')} />
            </View>
            {recent.map((t) => (
              <TxRow key={t.id} t={t} accounts={byId} />
            ))}
            <Button title="Ekstre içe aktar" kind="secondary" compact onPress={() => router.push('/budget/statement')} />
          </Card>

          <PersonalInflationCard />

          <WeekCard spent={week.expense} limit={prefs.weeklyLimit} />

          <Accounts accounts={accounts} balances={(a) => accountBalance(a, txs)} />
        </>
      )}
    </Screen>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8}>
      <ThemedText style={[styles.link, { color: theme.accent }]}>{label} ›</ThemedText>
    </Pressable>
  );
}

/** This week's spending against the user's own limit. */
function WeekCard({ spent, limit }: { spent: number; limit?: number }) {
  const theme = useTheme();
  const limitTl = limit ? limit / 100 : undefined;
  const ratio = limitTl ? spent / limitTl : 0;
  const over = limitTl !== undefined && spent > limitTl;

  return (
    <Card style={over ? { borderColor: theme.negativeBorder } : undefined}>
      <View style={styles.head}>
        <ThemedText style={styles.cardTitle}>Bu hafta harcadığın</ThemedText>
        {limitTl !== undefined && (
          <ThemedText type="smallBold" style={{ color: over ? theme.negative : theme.textSecondary }}>
            %{Math.round(ratio * 100)}
          </ThemedText>
        )}
      </View>
      <ThemedText style={[styles.week, { color: over ? theme.negative : theme.text }]}>
        {formatTL(spent)}
        {limitTl !== undefined && <ThemedText themeColor="textSecondary"> / {formatTL(limitTl)}</ThemedText>}
      </ThemedText>
      {limitTl !== undefined && (
        <View style={[styles.track, { backgroundColor: theme.border }]}>
          <View style={[styles.fill, { backgroundColor: over ? theme.negative : theme.accent, width: `${Math.min(100, ratio * 100)}%` }]} />
        </View>
      )}
      {over && (
        <ThemedText type="small" style={{ color: theme.negative }}>
          Limiti {formatTL(spent - limitTl!)} aştın. Hafta pazartesi yeniden başlar.
        </ThemedText>
      )}
      <LimitEditor
        label="Haftalık limit"
        set="Haftalık limit koy"
        change="Limiti değiştir"
        placeholder="5.000"
        value={limit}
        onSave={(minor) => setBudgetPrefs({ weeklyLimit: minor })}
      />
    </Card>
  );
}

/** Accounts grouped by type, each with its balance in its own currency. */
function Accounts({ accounts, balances }: { accounts: Account[]; balances: (a: Account) => number }) {
  const theme = useTheme();
  return (
    <Card>
      <View style={styles.head}>
        <ThemedText style={styles.cardTitle}>Hesaplar</ThemedText>
        <Link label="Hesap ekle" onPress={() => router.push('/budget/account')} />
      </View>
      {ACCOUNT_TYPES.filter((t) => accounts.some((a) => a.type === t.id)).map((t) => (
        <View key={t.id} style={styles.group}>
          <ThemedText type="caption" themeColor="textSecondary">
            {t.label}
          </ThemedText>
          {accounts
            .filter((a) => a.type === t.id)
            .map((a) => {
              const b = balances(a);
              return (
                <Pressable
                  key={a.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/budget/account', params: { id: a.id } })}
                  style={styles.dueRow}>
                  <Badge icon={t.icon} color={theme.accent} size={32} />
                  <ThemedText style={[styles.rowTitle, styles.flex]} numberOfLines={1}>
                    {a.name}
                  </ThemedText>
                  <ThemedText style={styles.rowTitle}>{money(b, a.currency)}</ThemedText>
                </Pressable>
              );
            })}
        </View>
      ))}
      {accounts.some((a) => a.currency !== 'TRY') && (
        <ThemedText type="caption" themeColor="textSecondary">
          Döviz hesapları toplam bakiyeye güncel kurla çevrilir.
        </ThemedText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.two },
  cardTitle: { fontSize: 19, lineHeight: 26, fontWeight: 700 },
  link: { fontSize: 15, fontWeight: 600 },
  week: { fontSize: 26, lineHeight: 32, fontWeight: 700 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  dueRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: 6 },
  rowTitle: { fontSize: 16, fontWeight: 600 },
  group: { gap: 2 },
  pair: { flexDirection: 'row', gap: Spacing.two },
});
