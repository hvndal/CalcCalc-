import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import Purchases, {
  DEVICE_IDENTIFIER_COLLECTION_MODE, INTRO_ELIGIBILITY_STATUS, LOG_LEVEL, STOREKIT_VERSION,
} from 'react-native-purchases';
import type { PurchasesPackage } from 'react-native-purchases';
import { mockAdapter, unavailableAdapter } from './mock';
import type { PlanOffer, PurchasesAdapter } from './types';

const ENTITLEMENT = 'pro';
const IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '';
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
// The screenshot flag is only meaningful in the web screenshot bundle; a native build never honours it.
const screenshotBuild = Platform.OS === 'web' && process.env.EXPO_PUBLIC_SHOT === '1';

let pkgs: Partial<Record<PlanOffer['id'], PurchasesPackage>> = {};

/** Configure the store once, before the first call. Every real call awaits this. */
let configuring: Promise<void> | null = null;
function ensureConfigured(): Promise<void> {
  if (!configuring) {
    configuring = (async () => {
      Purchases.setLogLevel(LOG_LEVEL.WARN);
      // MANUAL_ONLY: do not collect the IDFA/IDFV; we don't track.
      Purchases.configure({
        apiKey: IOS_KEY, storeKitVersion: STOREKIT_VERSION.STOREKIT_2,
        deviceIdentifierCollectionMode: DEVICE_IDENTIFIER_COLLECTION_MODE.MANUAL_ONLY,
      });
    })();
  }
  return configuring;
}

/** The user closed the store sheet. That is not an error and gets no message. */
export function isUserCancelled(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as { userCancelled?: boolean }).userCancelled === true;
}

const real: PurchasesAdapter = {
  async configure() {
    await ensureConfigured();
  },
  async isPro() {
    await ensureConfigured();
    const info = await Purchases.getCustomerInfo();
    return !!info.entitlements.active[ENTITLEMENT];
  },
  async isReachable() {
    try {
      await ensureConfigured();
      await Purchases.getCustomerInfo();
      return true;
    } catch {
      return false;
    }
  },
  async getOffers() {
    await ensureConfigured();
    const offerings = await Purchases.getOfferings();
    const cur = offerings.current;
    if (!cur) return [];
    const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility(
      [cur.monthly, cur.annual].filter(Boolean).map((p) => p!.product.identifier),
    );
    const out: PlanOffer[] = [];
    const add = (id: PlanOffer['id'], p: PurchasesPackage | null) => {
      if (!p) return;
      pkgs[id] = p;
      const e = eligibility[p.product.identifier];
      out.push({
        id,
        priceString: p.product.priceString,
        price: p.product.price,
        trialEligible: e?.status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE,
      });
    };
    add('yearly', cur.annual);
    add('monthly', cur.monthly);
    add('lifetime', cur.lifetime); // one-time purchase, never renews
    return out;
  },
  async purchase(id) {
    await ensureConfigured();
    const p = pkgs[id];
    if (!p) return false;
    try {
      const { customerInfo } = await Purchases.purchasePackage(p);
      return !!customerInfo.entitlements.active[ENTITLEMENT];
    } catch (e) {
      if (isUserCancelled(e)) return false;
      throw e;
    }
  },
  async restore() {
    await ensureConfigured();
    const info = await Purchases.restorePurchases();
    return !!info.entitlements.active[ENTITLEMENT];
  },
};

/**
 * Which store adapter this build uses:
 * - a build with the RevenueCat key uses the real store (TestFlight, App Store, dev client);
 * - development, Expo Go and the screenshot build use the free mock (never shipped);
 * - any other release build has no store, so it offers nothing and grants nothing.
 */
function pick(): PurchasesAdapter {
  if (IOS_KEY && !inExpoGo) return real;
  const dev = typeof __DEV__ !== 'undefined' && __DEV__;
  if (inExpoGo || dev || screenshotBuild) return mockAdapter;
  return unavailableAdapter;
}

export const purchases: PurchasesAdapter = pick();
