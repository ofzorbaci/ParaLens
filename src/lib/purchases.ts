// Subscriptions through App Store / Google Play, via RevenueCat. Apple and Google take the
// payment; RevenueCat validates receipts and tells us whether the "premium" entitlement is
// active (trial, renewal, cancellation and refunds included).
//
// Keys live in app.json → expo.extra.revenuecat. They are public SDK keys (appl_…, goog_…,
// test_…); the secret sk_… key must never be put in the app or the repository.

import Constants from 'expo-constants';
import { Platform } from 'react-native';
import Purchases, { type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';

import { NO_PREMIUM, type PremiumStatus } from './entitlements';
import { freeTrialDays, planPeriod, statusFromCustomerInfo } from './subscription-map';

type Config = { testApiKey?: string; iosApiKey?: string; androidApiKey?: string; entitlement?: string };

const config: Config = (Constants.expoConfig?.extra?.revenuecat as Config | undefined) ?? {};
const ENTITLEMENT = config.entitlement ?? 'premium';
/**
 * Development uses RevenueCat's Test Store, which simulates purchases without App Store or
 * Google Play. A release build started with a test key shows an alert and crashes, so the
 * test key is only ever picked in __DEV__; releases use the platform keys.
 */
const apiKey =
  (__DEV__ && config.testApiKey) || Platform.select({ ios: config.iosApiKey, android: config.androidApiKey }) || undefined;

export type Plan = {
  id: string;
  period: 'monthly' | 'yearly' | 'lifetime';
  /** full renewal price as the store formats it, e.g. "₺999,99" */
  priceString: string;
  price: number;
  currencyCode: string;
  /** free trial length in days, if the store offers one to this user */
  trialDays?: number;
  /** the store package; opaque outside this module */
  ref: unknown;
};

let configured = false;

/** True when real purchases can be made on this device. */
export function purchasesAvailable(): boolean {
  return configured;
}

export function toStatus(info: CustomerInfo): PremiumStatus {
  return statusFromCustomerInfo(info, ENTITLEMENT);
}

function toPlan(pkg: PurchasesPackage, period: Plan['period']): Plan {
  const p = pkg.product;
  return {
    id: p.identifier,
    period,
    priceString: p.priceString,
    price: p.price,
    currencyCode: p.currencyCode,
    trialDays: freeTrialDays(p.introPrice),
    ref: pkg,
  };
}

/** Configures the SDK once and reports entitlement changes (renewals, expiries, refunds). */
export async function initPurchases(onChange: (status: PremiumStatus) => void): Promise<PremiumStatus | undefined> {
  if (configured || !apiKey) return undefined;
  try {
    Purchases.configure({ apiKey });
    configured = true;
    Purchases.addCustomerInfoUpdateListener((info) => onChange(toStatus(info)));
    return toStatus(await Purchases.getCustomerInfo());
  } catch {
    configured = false;
    return undefined;
  }
}

/** Yearly, monthly and (if offered) lifetime plans from the current RevenueCat offering, yearly first. */
export async function loadPlans(): Promise<Plan[]> {
  if (!configured) return [];
  const offering = (await Purchases.getOfferings()).current;
  if (!offering) return [];
  // Yearly, monthly, then the one-time "Kurucu Üye" plan — whatever the packages are called.
  const order: Plan['period'][] = ['yearly', 'monthly', 'lifetime'];
  return offering.availablePackages
    .map((pkg) => ({ pkg, period: planPeriod(pkg) }))
    .filter((x): x is { pkg: PurchasesPackage; period: Plan['period'] } => !!x.period)
    .filter((x, i, all) => all.findIndex((y) => y.period === x.period) === i)
    .sort((a, b) => order.indexOf(a.period) - order.indexOf(b.period))
    .map((x) => toPlan(x.pkg, x.period));
}

/**
 * One non-personal flag on the RevenueCat customer, e.g. whether the user ever opened their personal
 * inflation, so paying rates can be compared between the two groups. No amounts, no identifiers.
 */
export function markUsage(key: 'kisisel_enflasyon', value: string) {
  if (!configured) return;
  try {
    void Purchases.setAttributes({ [key]: value }).catch(() => {});
  } catch {
    /* measurement must never break the app */
  }
}

/** Starts the store purchase sheet; undefined when the user cancels. */
export async function buy(plan: Plan): Promise<PremiumStatus | undefined> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(plan.ref as PurchasesPackage);
    return toStatus(customerInfo);
  } catch (e) {
    if ((e as { userCancelled?: boolean | null }).userCancelled) return undefined;
    throw new Error('Satın alma tamamlanamadı. Ödeme alınmadı; tekrar deneyebilirsin.');
  }
}

/** Restores a subscription bought on another device or before a reinstall. */
export async function restore(): Promise<PremiumStatus> {
  if (!configured) return NO_PREMIUM;
  return toStatus(await Purchases.restorePurchases());
}

export async function refreshStatus(): Promise<PremiumStatus | undefined> {
  if (!configured) return undefined;
  return toStatus(await Purchases.getCustomerInfo());
}

/** Store page for cancelling or changing the plan. */
export function manageSubscriptionsUrl(status: PremiumStatus): string {
  if (status.managementUrl) return status.managementUrl;
  return Platform.OS === 'android'
    ? 'https://play.google.com/store/account/subscriptions'
    : 'https://apps.apple.com/account/subscriptions';
}
