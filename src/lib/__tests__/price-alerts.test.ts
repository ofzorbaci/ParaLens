import { describe, expect, it } from 'vitest';

import { describeAlert, dueAlerts, type PriceAlert } from '../price-alerts';

const alerts: PriceAlert[] = [
  { id: 'a', asset: 'usd', above: true, price: 45 },
  { id: 'b', asset: 'gold', above: false, price: 5_000 },
  { id: 'c', asset: 'eur', above: true, price: 50, firedAt: '2026-11-20T10:00:00Z' },
  { id: 'd', asset: 'eur', above: false, price: 40 },
];

describe('döviz ve altın alarmı', () => {
  it('rings the alarms whose price was crossed, once', () => {
    const due = dueAlerts(alerts, { usd: 45.2, gold: 4_990, eur: 55 });
    expect(due.map((d) => d.alert.id)).toEqual(['a', 'b']);
    expect(due[0].title).toMatch(/^Dolar .*45,00.* üstüne çıktı$/);
    expect(due[1].title).toMatch(/altına indi$/);
  });

  it('stays quiet without a price', () => {
    expect(dueAlerts(alerts, {})).toEqual([]);
  });

  it('describes an alarm in words', () => {
    expect(describeAlert(alerts[1])).toMatch(/^Gram altın .*5\.000.* altına inince$/);
  });
});
