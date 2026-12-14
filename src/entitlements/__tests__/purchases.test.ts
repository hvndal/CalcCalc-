/* Tests load the store module with require() inside isolated registries, on purpose. */
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Store adapter selection and behaviour. The store SDK is mocked in jest.setup.ts; each test loads
 * a fresh copy of purchases.ts with the build environment it wants (key, __DEV__, screenshot flag).
 */

type Env = { key?: string; dev: boolean; shot?: boolean; web?: boolean };

function load(env: Env) {
  const g = globalThis as { __DEV__?: boolean };
  const prev = { key: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY, shot: process.env.EXPO_PUBLIC_SHOT, dev: g.__DEV__ };
  if (env.key) process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY = env.key;
  else delete process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY;
  if (env.shot) process.env.EXPO_PUBLIC_SHOT = '1';
  else delete process.env.EXPO_PUBLIC_SHOT;
  g.__DEV__ = env.dev;
  let loaded: { purchases: import('../types').PurchasesAdapter; sdk: any } | undefined;
  jest.isolateModules(() => {
    // the platform must be set in the same isolated registry the store module loads from
    const rn = require('react-native') as typeof import('react-native');
    rn.Platform.OS = env.web ? 'web' : 'ios';
    const mod = require('../purchases') as typeof import('../purchases');
    const sdk = require('react-native-purchases').default;
    loaded = { purchases: mod.purchases, sdk };
  });
  g.__DEV__ = prev.dev;
  if (prev.key === undefined) delete process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY; else process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY = prev.key;
  if (prev.shot === undefined) delete process.env.EXPO_PUBLIC_SHOT; else process.env.EXPO_PUBLIC_SHOT = prev.shot;
  return loaded!;
}

/** One yearly package, so getOffers() fills the purchase table. */
function yearlyOffering() {
  return {
    current: {
      annual: { identifier: '$rc_annual', product: { identifier: 'calccalc_yearly', priceString: '$24.99', price: 24.99 } },
      monthly: null,
      lifetime: null,
    },
  };
}

describe('store adapter selection', () => {
  it('a release build with no store key offers nothing and grants nothing', async () => {
    const { purchases, sdk } = load({ dev: false });
    expect(await purchases.getOffers()).toEqual([]);
    expect(await purchases.isPro()).toBe(false);
    expect(await purchases.purchase('monthly')).toBe(false);
    expect(await purchases.restore()).toBe(false);
    expect(sdk.purchasePackage).not.toHaveBeenCalled();
  });

  it('a development build with no key uses the free mock', async () => {
    const { purchases } = load({ dev: true });
    expect(await purchases.getOffers()).toHaveLength(3);
  });

  it('the web screenshot bundle uses the free mock', async () => {
    const { purchases } = load({ dev: false, shot: true, web: true });
    expect(await purchases.getOffers()).toHaveLength(3);
  });

  it('a native build never honours the screenshot flag', async () => {
    const { purchases } = load({ dev: false, shot: true });
    expect(await purchases.getOffers()).toEqual([]);
    expect(await purchases.purchase('yearly')).toBe(false);
  });

  it('a build with the key uses the real store', async () => {
    const { purchases, sdk } = load({ dev: false, key: 'appl_test' });
    sdk.getOfferings.mockResolvedValueOnce(yearlyOffering());
    const offers = await purchases.getOffers();
    expect(sdk.getOfferings).toHaveBeenCalled();
    expect(offers.map((o) => o.id)).toEqual(['yearly']);
  });
});

describe('real store adapter', () => {
  it('configures the store before the first entitlement check', async () => {
    const { purchases, sdk } = load({ dev: false, key: 'appl_test' });
    await purchases.isPro();
    expect(sdk.configure).toHaveBeenCalledTimes(1);
    expect(sdk.configure.mock.invocationCallOrder[0]).toBeLessThan(sdk.getCustomerInfo.mock.invocationCallOrder[0]);
  });

  it('configures once, however many calls follow', async () => {
    const { purchases, sdk } = load({ dev: false, key: 'appl_test' });
    await Promise.all([purchases.isPro(), purchases.getOffers(), purchases.restore()]);
    expect(sdk.configure).toHaveBeenCalledTimes(1);
  });

  it('reads trial eligibility from the ELIGIBLE value (2), not INELIGIBLE (1)', async () => {
    const { purchases, sdk } = load({ dev: false, key: 'appl_test' });
    sdk.getOfferings.mockResolvedValueOnce(yearlyOffering());
    sdk.checkTrialOrIntroductoryPriceEligibility.mockResolvedValueOnce({ calccalc_yearly: { status: 2 } });
    expect((await purchases.getOffers())[0].trialEligible).toBe(true);

    sdk.getOfferings.mockResolvedValueOnce(yearlyOffering());
    sdk.checkTrialOrIntroductoryPriceEligibility.mockResolvedValueOnce({ calccalc_yearly: { status: 1 } });
    expect((await purchases.getOffers())[0].trialEligible).toBe(false);
  });

  it('a cancelled store sheet resolves to false with no error', async () => {
    const { purchases, sdk } = load({ dev: false, key: 'appl_test' });
    sdk.getOfferings.mockResolvedValueOnce(yearlyOffering());
    await purchases.getOffers();
    sdk.purchasePackage.mockRejectedValueOnce(Object.assign(new Error('cancelled'), { userCancelled: true }));
    await expect(purchases.purchase('yearly')).resolves.toBe(false);
  });

  it('a real purchase failure still throws, so the paywall can say so', async () => {
    const { purchases, sdk } = load({ dev: false, key: 'appl_test' });
    sdk.getOfferings.mockResolvedValueOnce(yearlyOffering());
    await purchases.getOffers();
    sdk.purchasePackage.mockRejectedValueOnce(new Error('network down'));
    await expect(purchases.purchase('yearly')).rejects.toThrow('network down');
  });
});
