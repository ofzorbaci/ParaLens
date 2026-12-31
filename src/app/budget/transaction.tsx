import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AccountPicker, CategoryPicker, money } from '@/components/budget/parts';
import { DateField } from '@/components/date-field';
import { ThemedText } from '@/components/themed-text';
import { Button, Card, Choice, Field, IconButton, Screen } from '@/components/ui';
import { fontFor, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { category } from '@/lib/budget/categories';
import { addDays, fromMinor, toMinor } from '@/lib/budget/calc';
import { categoriesByUse, frequent } from '@/lib/budget/plan';
import { CURRENCY_SIGN, type Transaction, type TxType } from '@/lib/budget/types';
import { formatLongDate, formatMoneyInput, parseAmount, todayISO } from '@/lib/format';
import { tick } from '@/lib/haptics';
import { checkTransaction, deleteTransaction, ensureDefaultAccount, newBudgetId, saveTransaction, useBudget } from '@/state/budget';

const TYPES: { value: TxType; label: string }[] = [
  { value: 'expense', label: 'Gider' },
  { value: 'income', label: 'Gelir' },
  { value: 'transfer', label: 'Transfer' },
];

const text = (minor: number | undefined) => (minor === undefined ? '' : String(fromMinor(minor)).replace('.', ','));

/**
 * Add or edit an expense, an income, or a transfer between the user's own accounts. An amount and a
 * category are enough: the day is today and the account the last one used, both a tap away.
 */
export default function TransactionScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ id?: string; type?: TxType }>();
  const existing = useBudget((s) => s.transactions.find((t) => t.id === params.id));
  const accounts = useBudget((s) => s.accounts);
  const txs = useBudget((s) => s.transactions);
  const today = todayISO();

  const [type, setType] = useState<TxType>(existing?.type ?? params.type ?? 'expense');
  const [amount, setAmount] = useState(text(existing?.amount));
  const [categoryId, setCategoryId] = useState<string | undefined>(existing?.categoryId);
  const [accountId, setAccountId] = useState(existing?.accountId ?? txs[txs.length - 1]?.accountId ?? accounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState(existing?.toAccountId);
  const [toAmount, setToAmount] = useState(text(existing?.toAmount));
  const [date, setDate] = useState(existing?.date ?? today);
  const [note, setNote] = useState(existing?.note ?? '');
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const [details, setDetails] = useState(!!existing);
  const [saved, setSaved] = useState<string>();

  const from = accounts.find((a) => a.id === accountId);
  const to = accounts.find((a) => a.id === toAccountId);
  const crossCurrency = type === 'transfer' && !!from && !!to && from.currency !== to.currency;
  const kind = type === 'income' ? 'income' : 'expense';
  const close = () => (router.canGoBack() ? router.back() : router.replace('/butce'));

  const dayName = date === today ? 'Bugün' : date === addDays(today, -1) ? 'Dün' : formatLongDate(date);
  const repeats = existing || type === 'transfer' ? [] : frequent(txs, kind, today);

  const save = (another = false) => {
    const minor = toMinor(parseAmount(amount) ?? 0);
    const t: Transaction = {
      id: existing?.id ?? newBudgetId(),
      type,
      amount: minor,
      accountId: accountId || ensureDefaultAccount().id,
      toAccountId: type === 'transfer' ? toAccountId : undefined,
      toAmount: crossCurrency ? toMinor(parseAmount(toAmount) ?? 0) : undefined,
      categoryId: type === 'transfer' ? undefined : (categoryId ?? (kind === 'income' ? 'other-in' : 'other-out')),
      date,
      note: note.trim() || undefined,
      plannedId: existing?.plannedId,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    const problem = checkTransaction(t);
    if (problem) return setError(problem);
    saveTransaction(t);
    tick();
    if (!another) return close();
    setSaved(`${money(t.amount, from?.currency)} kaydedildi.`);
    setAmount('');
    setToAmount('');
    setNote('');
    setCategoryId(undefined);
  };

  return (
    <Screen tabs={false}>
      <View style={styles.header}>
        <IconButton name={{ ios: 'xmark', android: 'close', web: 'close' }} label="Kapat" onPress={close} />
        <ThemedText style={styles.title}>{existing ? 'İşlemi düzenle' : 'Yeni işlem'}</ThemedText>
      </View>

      <Choice
        options={TYPES}
        value={type}
        onChange={(v) => {
          setType(v);
          setCategoryId(undefined);
          setError(undefined);
        }}
      />

      <Card>
        <ThemedText type="small" themeColor="textSecondary">
          {type === 'transfer' ? 'Gönderilen tutar' : 'Tutar'}
        </ThemedText>
        <View style={styles.amountRow}>
          <ThemedText style={styles.sign} themeColor="textSecondary">
            {from ? CURRENCY_SIGN[from.currency] : '₺'}
          </ThemedText>
          <TextInput
            accessibilityLabel="Tutar"
            autoFocus={!existing}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={theme.textSecondary}
            style={[styles.amount, { color: theme.text }]}
            maxFontSizeMultiplier={1.3}
            value={formatMoneyInput(amount)}
            onChangeText={(v) => {
              setAmount(formatMoneyInput(v, true));
              setError(undefined);
              setSaved(undefined);
            }}
          />
        </View>
        {repeats.length > 0 && !amount && (
          <View style={styles.repeats}>
            {repeats.map((t) => (
              <Pressable
                key={t.id}
                accessibilityRole="button"
                accessibilityHint="Alanları doldurur"
                onPress={() => {
                  setAmount(text(t.amount));
                  setCategoryId(t.categoryId);
                  setAccountId(t.accountId);
                  setNote(t.note ?? '');
                  setSaved(undefined);
                }}
                style={[styles.repeat, { backgroundColor: theme.backgroundSelected }]}>
                <ThemedText type="small" numberOfLines={1}>
                  {t.note || category(t.categoryId).name} <ThemedText type="smallBold">{money(t.amount, accounts.find((a) => a.id === t.accountId)?.currency)}</ThemedText>
                </ThemedText>
              </Pressable>
            ))}
          </View>
        )}
        {type === 'transfer' && (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              Hangi hesaptan
            </ThemedText>
            <AccountPicker accounts={accounts} value={accountId} onChange={setAccountId} />
          </>
        )}
        {type === 'transfer' && (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              Hangi hesaba
            </ThemedText>
            <AccountPicker accounts={accounts} value={toAccountId} onChange={setToAccountId} exclude={accountId} />
            {accounts.length < 2 && (
              <Button title="Önce ikinci bir hesap ekle" kind="secondary" compact onPress={() => router.push('/budget/account')} />
            )}
            {crossCurrency && (
              <Field
                label={`${to!.name} hesabına geçen`}
                prefix={CURRENCY_SIGN[to!.currency]}
                keyboardType="decimal-pad"
                value={toAmount}
                onChangeText={setToAmount}
                hint="Farklı para birimleri arasında bankanın uyguladığı kurla geçen tutar."
              />
            )}
          </>
        )}
      </Card>

      {type !== 'transfer' && (
        <Card>
          <ThemedText type="smallBold">Kategori</ThemedText>
          <CategoryPicker options={categoriesByUse(txs, kind, today)} value={categoryId} onChange={setCategoryId} />
        </Card>
      )}

      {details ? (
        <Card>
          {type !== 'transfer' && accounts.length > 0 && (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                {type === 'income' ? 'Hangi hesaba' : 'Hangi hesaptan'}
              </ThemedText>
              <AccountPicker accounts={accounts} value={accountId} onChange={setAccountId} />
            </>
          )}
          <DateField label="Tarih" value={date} onChange={setDate} max={today} />
          <Choice
            options={[
              { value: today, label: 'Bugün' },
              { value: addDays(today, -1), label: 'Dün' },
            ]}
            value={date}
            onChange={setDate}
          />
          <Field label="Not (isteğe bağlı)" placeholder={type === 'income' ? 'ör. Ekim maaşı' : 'ör. Haftalık market'} value={note} onChangeText={setNote} />
        </Card>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${dayName}, ${from?.name ?? 'Nakit'}. Tarihi, hesabı ya da notu değiştir`}
          onPress={() => setDetails(true)}
          style={[styles.summary, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <ThemedText style={styles.summaryText} numberOfLines={1}>
            {[dayName, type === 'transfer' ? undefined : (from?.name ?? 'Nakit'), note].filter(Boolean).join(' · ')}
          </ThemedText>
          <ThemedText type="smallBold" style={{ color: theme.accent }}>
            Değiştir
          </ThemedText>
        </Pressable>
      )}

      {error && (
        <ThemedText type="small" style={{ color: theme.negative }}>
          {error}
        </ThemedText>
      )}
      {saved && (
        <ThemedText type="smallBold" accessibilityLiveRegion="polite" style={{ color: theme.positive }}>
          ✓ {saved}
        </ThemedText>
      )}
      <Button title="Kaydet" onPress={() => save()} />
      {!existing && <Button title="Kaydet, bir tane daha ekle" kind="secondary" onPress={() => save(true)} />}
      {type === 'transfer' && (
        <ThemedText type="small" themeColor="textSecondary">
          Transfer kendi hesapların arasında para taşır; gelir ya da gider sayılmaz.
        </ThemedText>
      )}
      {existing && (
        <Button
          title={confirming ? 'Emin misin? Sil' : 'İşlemi sil'}
          kind="danger"
          onPress={() => {
            if (!confirming) return setConfirming(true);
            deleteTransaction(existing.id);
            close();
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  title: { fontSize: 26, lineHeight: 32, fontWeight: 800, flex: 1 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  sign: { fontSize: 32, lineHeight: 40, fontWeight: 700 },
  amount: { flex: 1, minWidth: 0, fontSize: 40, fontFamily: fontFor(700), paddingVertical: 4 },
  repeats: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  repeat: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '100%' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, borderWidth: 1, borderRadius: 18, paddingHorizontal: 20, minHeight: 56 },
  summaryText: { flex: 1, fontSize: 16, fontWeight: 600 },
});
