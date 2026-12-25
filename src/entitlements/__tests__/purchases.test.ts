/* Tests load the store module with require() inside isolated registries, on purpose. */
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Direct StoreKit 2 (expo-iap) adapter selection and behaviour.
 */

type Env = { dev: boolean; hasNative?: boolean; shot?: boolean; web?: boolean };

jest.mock('expo-modules-core', () => {
  const actual = jest.requireActual('expo-modules-core');
  return {
    ...actual,
    requireOptionalNativeModule: jest.fn(() => ({})),
  };
});

function load(env: Env) {
  jest.clearAllMocks();
  const g = globalThis as { __DEV__?: boolean };
  const prev = { shot: process.env.EXPO_PUBLIC_SHOT, dev: g.__DEV__ };
  if (env.shot) process.env.EXPO_PUBLIC_SHOT = '1';
  else delete process.env.EXPO_PUBLIC_SHOT;
  g.__DEV__ = env.dev;

  let loaded: { purchases: import('../types').PurchasesAdapter; iap: jest.Mocked<typeof import('expo-iap')> } | undefined;
  jest.isolateModules(() => {
    const rn = require('react-native') as typeof import('react-native');
    rn.Platform.OS = env.web ? 'web' : 'ios';
    const core = require('expo-modules-core') as { requireOptionalNativeModule: jest.Mock };
    core.requireOptionalNativeModule.mockImplementation((name: string) =>
      name === 'ExpoIap' && env.hasNative !== false ? {} : null,
    );
    const iap = require('expo-iap') as jest.Mocked<typeof import('expo-iap')>;
    const mod = require('../purchases') as typeof import('../purchases');
    loaded = { purchases: mod.purchases, iap };
  });

  g.__DEV__ = prev.dev;
  if (prev.shot === undefined) delete process.env.EXPO_PUBLIC_SHOT;
  else process.env.EXPO_PUBLIC_SHOT = prev.shot;
  return loaded!;
}

function mockCatalog(iap: jest.Mocked<typeof import('expo-iap')>) {
  iap.fetchProducts.mockImplementation(async ({ type }) => {
    if (type === 'subs') {
      return [
        { id: 'calccalc.pro.yearly', displayPrice: '$24.99', price: 24.99 },
        { id: 'calccalc.pro.monthly', displayPrice: '$3.99', price: 3.99 },
      ] as unknown as Awaited<ReturnType<typeof iap.fetchProducts>>;
    }
    return [
      { id: 'calccalc.pro.lifetime', displayPrice: '$39.99', price: 39.99 },
    ] as unknown as Awaited<ReturnType<typeof iap.fetchProducts>>;
  });
}

describe('store adapter selection', () => {
  it('a release build without native ExpoIap offers nothing and grants nothing', async () => {
    const { purchases, iap } = load({ dev: false, hasNative: false });
    expect(await purchases.getOffers()).toEqual([]);
    expect(await purchases.isPro()).toBe(false);
    expect(await purchases.purchase('monthly')).toBe(false);
    expect(await purchases.restore()).toBe(false);
    expect(iap.requestPurchase).not.toHaveBeenCalled();
  });

  it('a development build uses the free mock', async () => {
    const { purchases } = load({ dev: true });
    expect(await purchases.getOffers()).toHaveLength(3);
  });

  it('the web screenshot bundle uses the free mock', async () => {
    const { purchases } = load({ dev: false, shot: true, web: true, hasNative: false });
    expect(await purchases.getOffers()).toHaveLength(3);
  });

  it('a native build never honours the screenshot flag', async () => {
    const { purchases } = load({ dev: false, shot: true, hasNative: false });
    expect(await purchases.getOffers()).toEqual([]);
    expect(await purchases.purchase('yearly')).toBe(false);
  });

  it('a native iOS release build uses direct StoreKit 2 via expo-iap', async () => {
    const { purchases, iap } = load({ dev: false, hasNative: true });
    mockCatalog(iap);
    const offers = await purchases.getOffers();
    expect(iap.initConnection).toHaveBeenCalledTimes(1);
    expect(offers.map((o) => o.id)).toEqual(['yearly', 'monthly', 'lifetime']);
    expect(offers.map((o) => o.priceString)).toEqual(['$24.99', '$3.99', '$39.99']);
  });
});

describe('real StoreKit 2 adapter', () => {
  it('initializes StoreKit once, however many calls follow', async () => {
    const { purchases, iap } = load({ dev: false, hasNative: true });
    await Promise.all([purchases.isPro(), purchases.getOffers(), purchases.restore()]);
    expect(iap.initConnection).toHaveBeenCalledTimes(1);
  });

  it('checks owned Pro purchases on isPro and restore', async () => {
    const { purchases, iap } = load({ dev: false, hasNative: true });
    iap.getAvailablePurchases.mockResolvedValueOnce([] as never);
    expect(await purchases.isPro()).toBe(false);

    iap.getAvailablePurchases.mockResolvedValueOnce([{ productId: 'calccalc.pro.lifetime' }] as never);
    expect(await purchases.restore()).toBe(true);
    expect(iap.restorePurchases).toHaveBeenCalledTimes(1);
  });

  it('finishes a completed purchase and resolves true', async () => {
    const { purchases, iap } = load({ dev: false, hasNative: true });
    let onUpdate: ((p: { productId: string }) => void) | undefined;
    iap.purchaseUpdatedListener.mockImplementation(((cb: (p: { productId: string }) => void) => {
      onUpdate = cb;
      return { remove: jest.fn() };
    }) as never);
    mockCatalog(iap);
    await purchases.getOffers();
    iap.requestPurchase.mockImplementationOnce(async () => {
      onUpdate?.({ productId: 'calccalc.pro.yearly' });
      return undefined as never;
    });
    await expect(purchases.purchase('yearly')).resolves.toBe(true);
    expect(iap.finishTransaction).toHaveBeenCalledTimes(1);
  });

  it('a cancelled store sheet resolves to false with no error', async () => {
    const { purchases, iap } = load({ dev: false, hasNative: true });
    mockCatalog(iap);
    await purchases.getOffers();
    iap.requestPurchase.mockRejectedValueOnce({ code: 'user-cancelled' });
    await expect(purchases.purchase('yearly')).resolves.toBe(false);
  });

  it('a real purchase failure still throws, so the paywall can say so', async () => {
    const { purchases, iap } = load({ dev: false, hasNative: true });
    mockCatalog(iap);
    await purchases.getOffers();
    iap.requestPurchase.mockRejectedValueOnce(new Error('network down'));
    await expect(purchases.purchase('yearly')).rejects.toThrow('network down');
  });
});
