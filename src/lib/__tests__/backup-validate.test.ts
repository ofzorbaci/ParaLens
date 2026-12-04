import { describe, expect, it } from 'vitest';

import { cleanBudget, cleanHoldings, cleanSettings } from '../backup-validate';
import { formatStamp, isRealDate } from '../format';
import { renewSavingsThisYear } from '../karne';
import { describeAlert } from '../price-alerts';
import { nextMaturity } from '../renew';
import { tasteDaysLeft } from '../taste';
import type { Holding } from '../types';

const good: Holding = { id: 'a', kind: 'deposit', name: 'Mevduat', buyDate: '2025-01-01', quantity: 1, unitCost: 100_000, grossRate: 45, termDays: 32 };

describe('restored data cannot break the app', () => {
  it('keeps good holdings and drops ones that would crash a screen', () => {
    const out = cleanHoldings([good, { ...good, id: 'b', buyDate: undefined }, { ...good, id: 'c', buyDate: '2025-13-01' }, null, { ...good, id: 'd', kind: 'x' }]);
    expect(out.map((h) => h.id)).toEqual(['a']);
  });

  it('removes an absurd deposit term instead of keeping it', () => {
    const [h] = cleanHoldings([{ ...good, termDays: 100_000_000 }]);
    expect(h.termDays).toBeUndefined();
  });

  it('removes settings of the wrong shape', () => {
    const s = cleanSettings({
      inflationSource: 'custom',
      customAnnualRate: 50,
      renewLog: [{ id: 'r', maturity: '2026-05-01', diff: 10 }, {}, { maturity: 5 }],
      lastEncryptedBackupAt: 'x',
      priceAlerts: [{ id: '1', asset: 'gbp', above: true, price: 1 }, { id: '2', asset: 'usd', above: true, price: 40 }],
      goal: { amount: 'a' },
      hideAmounts: 'yes',
    });
    expect(s.renewLog).toEqual([{ id: 'r', maturity: '2026-05-01', diff: 10 }]);
    expect(s.lastEncryptedBackupAt).toBeUndefined();
    expect(s.priceAlerts?.map((a) => a.id)).toEqual(['2']);
    expect(s.goal).toBeUndefined();
    expect(s.hideAmounts).toBeUndefined();
    expect(s.customAnnualRate).toBe(50);
    expect(cleanSettings(null)).toEqual({});
  });

  it('drops budget rows that would corrupt balances', () => {
    const acc = { id: 'k', name: 'Nakit', type: 'cash', currency: 'TRY', opening: 0, createdAt: '2026-01-01' };
    const tx = { id: 't', type: 'expense', amount: 100, accountId: 'k', date: '2026-01-02', createdAt: '2026-01-02' };
    const b = cleanBudget({
      accounts: [acc, { id: 'z' }],
      transactions: [tx, { ...tx, id: 'u', amount: 0 }, { ...tx, id: 'v', type: 'transfer', toAccountId: 'k' }, null],
      planned: [],
      prefs: { remindPayments: 'x' },
    });
    expect(b?.accounts.map((a) => a.id)).toEqual(['k']);
    expect(b?.transactions.map((t) => t.id)).toEqual(['t']);
    expect(b?.prefs).toEqual({});
    expect(cleanBudget({ accounts: [] })).toBeUndefined();
  });
});

describe('screens survive damaged values', () => {
  it('checks calendar dates', () => {
    expect(isRealDate('2025-02-28')).toBe(true);
    expect(isRealDate('2025-02-30')).toBe(false);
    expect(isRealDate('2025-13-01')).toBe(false);
  });

  it('returns no maturity instead of throwing', () => {
    expect(nextMaturity({ ...good, termDays: 100_000_000 }, '2026-01-01')).toBeUndefined();
    expect(nextMaturity({ ...good, buyDate: '2025-13-01' }, '2026-01-01')).toBeUndefined();
    expect(nextMaturity(good, '2025-01-10')).toBe('2025-02-02');
  });

  it('tolerates a malformed renew log, alert and stamp', () => {
    expect(renewSavingsThisYear({} as never, '2026-05-01')).toBe(0);
    expect(renewSavingsThisYear([{}] as never, '2026-05-01')).toBe(0);
    expect(describeAlert({ id: '1', asset: 'gbp' as never, above: true, price: 1 })).toContain('gbp');
    expect(formatStamp('x')).toBe('—');
  });

  it('a first-open date in the future gives no free days', () => {
    expect(tasteDaysLeft('2040-01-01T00:00:00Z', new Date('2026-12-01T00:00:00Z'))).toBe(0);
  });
});
