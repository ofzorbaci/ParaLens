// Subscriptions through App Store / Google Play, via RevenueCat. Apple and Google take the
// payment; RevenueCat validates receipts and tells us whether the "premium" entitlement is
// active (trial, renewal, cancellation and refunds included).
//
// Keys live in app.json → expo.extra.revenuecat. They are public SDK keys (appl_…, goog_…,
// test_…); the secret sk_… key must never be put in the app or the repository.

import AsyncStorage from '@react-native-async-storage/async-storage';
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
let onStatus: ((status: PremiumStatus) => void) | undefined;

/**
 * Set once someone has bought or restored. Until then the app starts without RevenueCat, so people
 * who never open the paywall send it nothing. "Tüm verileri sil" keeps it, like the subscription.
 */
const CUSTOMER_KEY = 'gg.storeCustomer.v1';

function rememberCustomer() {
  AsyncStorage.setItem(CUSTOMER_KEY, 'true').catch(() => {});
}

/** True when real purchases can be made on this device. */
export function purchasesAvailable(): boolean {
  return !!apiKey;
}

/** Starts the SDK the first time it is needed; false when this build has no store key. */
function connect(): boolean {
  if (configured) return true;
  if (!apiKey) return false;
  try {
    Purchases.configure({ apiKey });
    configured = true;
    Purchases.addCustomerInfoUpdateListener((info) => onStatus?.(toStatus(info)));
  } catch {
    configured = false;
  }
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

/** At launch: checks the subscription of someone who has bought; does nothing for everyone else. */
export async function initPurchases(onChange: (status: PremiumStatus) => void): Promise<PremiumStatus | undefined> {
  onStatus = onChange;
  try {
    if (!(await AsyncStorage.getItem(CUSTOMER_KEY)) || !connect()) return undefined;
    return toStatus(await Purchases.getCustomerInfo());
  } catch {
    return undefined;
  }
}

/**
 * Yearly, monthly and (if offered) lifetime plans from the current RevenueCat offering, yearly first.
 * Only the paywall passes `connectFirst`; cards elsewhere show prices only once it has been opened.
 */
export async function loadPlans(connectFirst = false): Promise<Plan[]> {
  if (!(connectFirst ? connect() : configured)) return [];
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

/** Starts the store purchase sheet; undefined when the user cancels. */
export async function buy(plan: Plan): Promise<PremiumStatus | undefined> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(plan.ref as PurchasesPackage);
    rememberCustomer();
    return toStatus(customerInfo);
  } catch (e) {
    if ((e as { userCancelled?: boolean | null }).userCancelled) return undefined;
    // A payment waiting for approval may still go through; look for it at the next launch.
    rememberCustomer();
    throw new Error('Satın alma tamamlanamadı. Ödeme alınmadı; tekrar deneyebilirsin.');
  }
}

/** Restores a subscription bought on another device or before a reinstall. */
export async function restore(): Promise<PremiumStatus> {
  if (!connect()) return NO_PREMIUM;
  const status = toStatus(await Purchases.restorePurchases());
  if (status.active) rememberCustomer();
  return status;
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
