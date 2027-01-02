// What Premium unlocks. The free tier answers the core question in full — every holding, the
// real-return score, the ENAG/personal total in one line, and at every maturity which of deposit,
// dollar or gold protected best — and never locks the user's data. Premium sells the lira
// amounts, the longer windows, history, scenarios and tools.

import type { Holding } from './types';

export type PremiumFeature =
  | 'enagDetail'
  | 'personalBasket'
  | 'renewUnlimited'
  | 'usdReal'
  | 'powerChart'
  | 'benchmarks'
  | 'scenario'
  | 'alternatives'
  | 'rateReminders'
  | 'goals'
  | 'portfolios'
  | 'budgetAnalysis'
  | 'personalInflation'
  | 'netWorth'
  | 'budgetReminders'
  | 'fundVsDeposit'
  | 'priceAlerts';

export const PREMIUM_FEATURES: { id: PremiumFeature; title: string; detail: string }[] = [
  { id: 'renewUnlimited', title: 'Tam “Yenilesem mi?”', detail: 'Lira farkı, son 3 ve 12 ay; ücretsizde yalnızca sıralama' },
  { id: 'fundVsDeposit', title: 'Fonun mu, mevduat mı?', detail: 'Para piyasası fonunun mevduata göre farkı, her hafta yüzde ve lira olarak' },
  { id: 'priceAlerts', title: 'Döviz ve altın alarmı', detail: 'Dolar, euro ya da gram altın belirlediğin fiyata gelince haber' },
  { id: 'usdReal', title: 'Dolar bazında reel getiri', detail: 'Varlıkların ABD enflasyonuna göre gerçek değeri' },
  { id: 'enagDetail', title: 'ENAG ve kendi enflasyonun', detail: 'Her varlık için ayrı ayrı' },
  { id: 'personalBasket', title: 'Kişisel enflasyon sepeti', detail: 'Kira, gıda, ulaşım… kendi ağırlıklarınla' },
  { id: 'powerChart', title: 'Alım gücü grafiği ve zaman makinesi', detail: 'Birikiminin ay ay gerçek değeri' },
  { id: 'benchmarks', title: 'Kıyas grafiği', detail: 'Dolar, euro, altın, BIST 100, mevduat ve TÜFE ile reel kıyas' },
  { id: 'scenario', title: 'Senaryo hesabı', detail: 'Enflasyon farklı gelirse ne olur' },
  { id: 'alternatives', title: 'Karşılaştırma', detail: 'Dolarda ya da mevduatta tutsaydın' },
  { id: 'goals', title: 'Hedefler ve alarmlar', detail: '“Reel getirim sıfırın altına düşerse haber ver”' },
  { id: 'rateReminders', title: 'Faiz kararı bildirimi', detail: 'TCMB kararı açıklanınca haber' },
  { id: 'portfolios', title: 'Çoklu portföy', detail: 'Senin, eşinin, çocuğunun birikimi ayrı' },
  { id: 'personalInflation', title: 'Kalem kalem kişisel enflasyon', detail: 'Hangi harcaman enflasyonunu ne kadar yükseltiyor' },
  { id: 'netWorth', title: 'Net varlık ve ay sonu karnesi', detail: 'Tüm birikim ve hesapların TL ve dolar olarak; maaşının alım gücü' },
  { id: 'budgetAnalysis', title: 'Bütçe analizleri', detail: 'Geçmiş dönemler, günlük harcama haritası, hesap bazında harcama' },
  { id: 'budgetReminders', title: 'Ödeme günü hatırlatması', detail: 'Fatura ve üyeliklerin vadesinde bildirim' },
];

/**
 * Narrowed for launch ("Ürün merceği"): these stay in the code but are hidden from screens and
 * the paywall, so the offer reads as one clear lens. Data the user already has is never hidden.
 */
export const LAUNCH_HIDDEN: readonly PremiumFeature[] = ['scenario', 'goals', 'portfolios', 'budgetAnalysis'];

export function isLaunched(feature: PremiumFeature): boolean {
  return !LAUNCH_HIDDEN.includes(feature);
}

/** What the paywall lists: everything Premium sells at launch. */
export const OFFERED_FEATURES = PREMIUM_FEATURES.filter((f) => isLaunched(f.id));

/** The paywall's three lines: what the features add up to. The full list is one tap away. */
export const PREMIUM_OUTCOMES: { title: string; detail: string; features: PremiumFeature[] }[] = [
  {
    title: 'Senin enflasyonun, kalem kalem',
    detail: 'Hangi harcaman yükseltiyor; her varlığını ona karşı ölç',
    features: ['personalInflation', 'personalBasket', 'enagDetail'],
  },
  {
    title: 'Paran başka yerde olsaydı?',
    detail: 'Dolar, altın, BIST 100, mevduat ve fonla kıyas, lira lira',
    features: ['renewUnlimited', 'benchmarks', 'alternatives', 'usdReal', 'fundVsDeposit'],
  },
  {
    title: 'Birikiminin ve maaşının gerçek gücü',
    detail: 'Ay ay alım gücü, net varlık; önemli günlerde haber',
    features: ['powerChart', 'netWorth', 'priceAlerts', 'rateReminders', 'budgetReminders'],
  },
];

/** The outcome that holds the feature the user came from first, then what fits their money. */
export function rankOutcomes(lead: PremiumFeature[], from?: PremiumFeature) {
  const rank = (fs: PremiumFeature[]) => (from && fs.includes(from) ? -1 : Math.min(...fs.map((f) => (lead.includes(f) ? lead.indexOf(f) : 10))));
  return [...PREMIUM_OUTCOMES].sort((a, b) => rank(a.features) - rank(b.features));
}

export function canUse(_feature: PremiumFeature, premium: boolean): boolean {
  return premium;
}

/** Every holding is free; the limit was removed because it left no reason to pay for depth. */
export function canAddHolding(_currentCount: number, _premium: boolean): boolean {
  return true;
}

export type Showcase = { key: 'maturity' | 'wealth' | 'general'; title: string; subtitle: string; lead: PremiumFeature[] };

/** Paywall facts that are set in the stores, repeated here only as labels. */
export const LIFETIME_SEATS = 2000;
/** The founder yearly price runs this long from the day the app opens in the stores. */
export const FOUNDER_DAYS = 30;
export const YEARLY_AFTER_FOUNDER = '₺399,99';

/**
 * Whether the yearly plan is still at the founder price, and its last day. Before the launch day is
 * published in the feed the price is open and the day unknown.
 */
export function founderYearly(launchedAt: string | undefined, today: string): { open: boolean; until?: string } {
  const start = launchedAt ? Date.parse(`${launchedAt}T00:00:00Z`) : Number.NaN;
  if (Number.isNaN(start)) return { open: true };
  const until = new Date(start + FOUNDER_DAYS * 86_400_000).toISOString().slice(0, 10);
  return { open: today <= until, until };
}

/**
 * One product name, "ParaLens Premium", always. The subtitle and the first features follow
 * the user's money: deposit holders get the maturity-day pack,
 * people who only hold dollars or gold get the "real wealth" pack. Everything stays included.
 */
export function premiumShowcase(holdings: Holding[]): Showcase {
  const own = holdings.filter((h) => !h.sample);
  if (own.some((h) => h.kind === 'deposit')) {
    return {
      key: 'maturity',
      title: 'ParaLens Premium',
      subtitle: 'Her vadede paranın nerede daha iyi korunduğunu liralarla gör.',
      lead: ['personalInflation', 'renewUnlimited', 'usdReal'],
    };
  }
  if (own.length > 0 && own.every((h) => h.kind === 'usd' || h.kind === 'eur' || h.kind === 'gbp' || h.kind === 'gold')) {
    return {
      key: 'wealth',
      title: 'ParaLens Premium',
      subtitle: 'Dövizin ve altının sadece TL’ye değil, kendi enflasyonuna karşı da ölçülsün.',
      lead: ['usdReal', 'personalInflation', 'renewUnlimited'],
    };
  }
  return {
    key: 'general',
    title: 'ParaLens Premium',
    subtitle: 'Senin enflasyonun kaç? Harcamandan hesaplar, birikimini ona karşı ölçer.',
    lead: ['personalInflation', 'renewUnlimited', 'usdReal'],
  };
}

export type PremiumStatus = {
  active: boolean;
  /** subscription is in its free trial */
  trial: boolean;
  /** ISO time the current period ends; undefined for lifetime or unknown */
  expiresAt?: string;
  /** a one-time "Kurucu Üye" purchase: never expires, nothing to manage or cancel */
  lifetime?: boolean;
  willRenew: boolean;
  productId?: string;
  /** where the entitlement came from; 'dev' is the development-only switch */
  source: 'store' | 'dev' | 'none';
  /** store page where the user cancels or changes the plan */
  managementUrl?: string;
};

export const NO_PREMIUM: PremiumStatus = { active: false, trial: false, willRenew: false, source: 'none' };

/** Yearly price expressed per month, and the saving against paying monthly for a year. */
export function yearlySavings(monthlyPrice: number, yearlyPrice: number): { perMonth: number; savingPct: number } {
  const perMonth = yearlyPrice / 12;
  const savingPct = monthlyPrice > 0 ? Math.round((1 - yearlyPrice / (monthlyPrice * 12)) * 100) : 0;
  return { perMonth, savingPct: Math.max(0, savingPct) };
}
