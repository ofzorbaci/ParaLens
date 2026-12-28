/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { revenuecat: { testApiKey: 'test_key' } } } } }));

const KEY = 'gg.storeCustomer.v1';

/** A fresh copy of the modules, as after an app launch. */
function launch() {
  jest.resetModules();
  const storageModule = require('@react-native-async-storage/async-storage');
  const Purchases = require('react-native-purchases').default;
  Purchases.getCustomerInfo.mockResolvedValue({ entitlements: { active: {}, all: {} } });
  return {
    storage: storageModule.default ?? storageModule,
    Purchases,
    lib: require('@/lib/purchases') as typeof import('@/lib/purchases'),
  };
}

describe('RevenueCat starts only when the user needs it', () => {
  it('stays off at launch and on the cards, and starts with the paywall', async () => {
    const { Purchases, lib } = launch();
    expect(lib.purchasesAvailable()).toBe(true);
    await lib.initPurchases(() => {});
    expect(await lib.loadPlans()).toEqual([]);
    expect(Purchases.configure).not.toHaveBeenCalled();

    await lib.loadPlans(true);
    expect(Purchases.configure).toHaveBeenCalledTimes(1);
  });

  it('starts at launch for someone who has bought', async () => {
    const { storage, Purchases, lib } = launch();
    await storage.setItem(KEY, 'true');
    await lib.initPurchases(() => {});
    expect(Purchases.configure).toHaveBeenCalledTimes(1);
  });

  it('remembers a buyer, but not a cancelled purchase', async () => {
    const { storage, Purchases, lib } = launch();
    await storage.removeItem(KEY);
    const plan = { ref: {} } as import('@/lib/purchases').Plan;
    Purchases.purchasePackage = jest.fn().mockRejectedValueOnce({ userCancelled: true });
    expect(await lib.buy(plan)).toBeUndefined();
    expect(await storage.getItem(KEY)).toBeNull();

    Purchases.purchasePackage.mockResolvedValueOnce({ customerInfo: { entitlements: { active: {}, all: {} } } });
    await lib.buy(plan);
    expect(await storage.getItem(KEY)).toBe('true');
  });
});
