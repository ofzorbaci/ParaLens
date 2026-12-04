// Döviz ve altın alarmı (Premium): "Dolar 45 TL'yi geçince haber ver". Checked whenever the app
// refreshes prices; each alarm rings once and then waits until the user sets it again.

import type { LivePrices } from './types';

export type AlertAsset = 'usd' | 'eur' | 'gold';
export type PriceAlert = { id: string; asset: AlertAsset; above: boolean; price: number; firedAt?: string };

export const ALERT_ASSETS: { value: AlertAsset; label: string }[] = [
  { value: 'usd', label: 'Dolar' },
  { value: 'eur', label: 'Euro' },
  { value: 'gold', label: 'Gram altın' },
];

const label = (a: AlertAsset) => ALERT_ASSETS.find((x) => x.value === a)?.label ?? String(a);

const tl = (n: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 }).format(n);

/** The alarms that ring now, with their message; alarms already rung or without a price stay quiet. */
export function dueAlerts(alerts: PriceAlert[], prices: LivePrices): { alert: PriceAlert; title: string; body: string }[] {
  return alerts
    .filter((a) => !a.firedAt)
    .map((a) => ({ a, now: prices[a.asset] }))
    .filter(({ a, now }) => now !== undefined && (a.above ? now >= a.price : now <= a.price))
    .map(({ a, now }) => ({
      alert: a,
      title: `${label(a.asset)} ${tl(a.price)} ${a.above ? 'üstüne çıktı' : 'altına indi'}`,
      body: `Şu an ${tl(now!)}. Alarmın bir kez çaldı; istersen Araçlar’dan yeniden kur.`,
    }));
}

/** The alarm in words, for the list on Araçlar. */
export function describeAlert(a: PriceAlert): string {
  return `${label(a.asset)} ${tl(a.price)} ${a.above ? 'üstüne çıkınca' : 'altına inince'}`;
}
