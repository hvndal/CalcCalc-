import Constants, { ExecutionEnvironment } from 'expo-constants';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import { mockAdapter, unavailableAdapter } from './mock';
import type { PlanOffer, PurchasesAdapter } from './types';

type IapLib = typeof import('expo-iap');
type IapPurchase = import('expo-iap').Purchase;
type IapError = Parameters<Parameters<IapLib['purchaseErrorListener']>[0]>[0];
type IapProduct = import('expo-iap').ProductOrSubscription;

const SUB_SKUS: Partial<Record<PlanOffer['id'], string>> = {
  yearly: 'calccalc.pro.yearly',
  monthly: 'calccalc.pro.monthly',
};
const LIFETIME_SKU = 'calccalc.pro.lifetime';

const SKU_BY_ID: Record<PlanOffer['id'], string> = {
  yearly: SUB_SKUS.yearly!,
  monthly: SUB_SKUS.monthly!,
  lifetime: LIFETIME_SKU,
};
const ALL_SKUS = new Set<string>(Object.values(SKU_BY_ID));

const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
// The screenshot flag is only meaningful in the web screenshot bundle; a native build never honours it.
const screenshotBuild = Platform.OS === 'web' && process.env.EXPO_PUBLIC_SHOT === '1';

let lib: IapLib | null | undefined;
let ready: Promise<void> | null = null;
const loadedPrices: Partial<Record<PlanOffer['id'], PlanOffer>> = {};
const waiting = new Map<string, { resolve: (ok: boolean) => void; reject: (err: unknown) => void }>();

function loadIap(): IapLib | null {
  if (lib !== undefined) return lib;
  if (Platform.OS !== 'ios' || inExpoGo || !requireOptionalNativeModule('ExpoIap')) {
    lib = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    lib = require('expo-iap') as IapLib;
  } catch {
    lib = null;
  }
  return lib;
}

/** The user closed the store sheet. That is not an error and gets no message. */
export function isUserCancelled(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const obj = e as { userCancelled?: boolean; code?: string };
  return obj.userCancelled === true || obj.code === 'user-cancelled' || obj.code === 'E_USER_CANCELLED';
}

function settle(sku: string | undefined, fn: (w: { resolve: (ok: boolean) => void; reject: (err: unknown) => void }) => void) {
  if (sku && waiting.has(sku)) {
    const w = waiting.get(sku)!;
    waiting.delete(sku);
    fn(w);
    return;
  }
  for (const [k, w] of waiting.entries()) {
    waiting.delete(k);
    fn(w);
  }
}

/** Configure StoreKit 2 once, before the first call. Every real call awaits this. */
function ensureConfigured(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const L = loadIap();
      if (!L) throw new Error('StoreKit unavailable');
      await L.initConnection();
      L.purchaseUpdatedListener(async (p: IapPurchase) => {
        try {
          await L.finishTransaction({ purchase: p, isConsumable: false });
        } catch {
          // Keep entitlement handling resilient even if finishing is retried by StoreKit.
        }
        if (ALL_SKUS.has(p.productId)) {
          settle(p.productId, (w) => w.resolve(true));
        }
      });
      L.purchaseErrorListener((err: IapError) => {
        const sku = err?.productId ?? undefined;
        if (isUserCancelled(err)) settle(sku, (w) => w.resolve(false));
        else settle(sku, (w) => w.reject(err ?? new Error('Purchase failed')));
      });
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

function toOffer(id: PlanOffer['id'], p: IapProduct): PlanOffer {
  const numericPrice =
    typeof p.price === 'number'
      ? p.price
      : Number(String(p.price ?? p.displayPrice ?? '').replace(/[^0-9.]/g, '')) || 0;
  return {
    id,
    priceString: p.displayPrice || String(p.price ?? ''),
    price: numericPrice,
    trialEligible: false,
  };
}

async function hasAnyProPurchase(L: IapLib): Promise<boolean> {
  const list = await L.getAvailablePurchases();
  return (list ?? []).some((p) => ALL_SKUS.has(p.productId));
}

const real: PurchasesAdapter = {
  async configure() {
    await ensureConfigured();
  },
  async isPro() {
    await ensureConfigured();
    const L = loadIap();
    if (!L) return false;
    return hasAnyProPurchase(L);
  },
  async isReachable() {
    try {
      await ensureConfigured();
      const L = loadIap();
      if (!L) return false;
      await L.getAvailablePurchases();
      return true;
    } catch {
      return false;
    }
  },
  async getOffers() {
    await ensureConfigured();
    const L = loadIap();
    if (!L) return [];
    const [subs, iaps] = await Promise.all([
      L.fetchProducts({ skus: [SUB_SKUS.yearly!, SUB_SKUS.monthly!], type: 'subs' }).catch(() => []),
      L.fetchProducts({ skus: [LIFETIME_SKU], type: 'in-app' }).catch(() => []),
    ]);
    const all = [...(subs ?? []), ...(iaps ?? [])] as IapProduct[];
    const out: PlanOffer[] = [];
    for (const id of ['yearly', 'monthly', 'lifetime'] as const) {
      const sku = SKU_BY_ID[id];
      const hit = all.find((p) => p.id === sku);
      if (hit) {
        const offer = toOffer(id, hit);
        loadedPrices[id] = offer;
        out.push(offer);
      }
    }
    return out;
  },
  async purchase(id) {
    await ensureConfigured();
    const L = loadIap();
    if (!L) return false;
    if (!loadedPrices[id]) return false;
    const sku = SKU_BY_ID[id];
    const type = id === 'lifetime' ? 'in-app' : 'subs';
    return new Promise<boolean>((resolve, reject) => {
      waiting.set(sku, { resolve, reject });
      Promise.resolve(
        L.requestPurchase({
          request: { apple: { sku } },
          type,
        }),
      ).catch((e) => {
        if (!waiting.has(sku)) return;
        waiting.delete(sku);
        if (isUserCancelled(e)) resolve(false);
        else reject(e);
      });
    });
  },
  async restore() {
    await ensureConfigured();
    const L = loadIap();
    if (!L) return false;
    try {
      await L.restorePurchases();
    } catch {
      // Ignore restore sync errors and still check StoreKit's current entitlements.
    }
    return hasAnyProPurchase(L);
  },
};

/**
 * Which store adapter this build uses:
 * - development, Expo Go and the web screenshot build use the free mock (never shipped);
 * - any native iOS build with ExpoIap linked uses direct Apple StoreKit 2 (no third-party keys);
 * - any other build has no store, so it offers nothing and grants nothing.
 */
function pick(): PurchasesAdapter {
  const dev = typeof __DEV__ !== 'undefined' && __DEV__;
  if (inExpoGo || dev || screenshotBuild) return mockAdapter;
  if (Platform.OS === 'ios' && requireOptionalNativeModule('ExpoIap')) {
    loadIap();
    return real;
  }
  return unavailableAdapter;
}

export const purchases: PurchasesAdapter = pick();
