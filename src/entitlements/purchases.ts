import Constants, { ExecutionEnvironment } from 'expo-constants';
import Purchases, { DEVICE_IDENTIFIER_COLLECTION_MODE, LOG_LEVEL, STOREKIT_VERSION } from 'react-native-purchases';
import type { PurchasesPackage } from 'react-native-purchases';
import { mockAdapter } from './mock';
import type { PlanOffer, PurchasesAdapter } from './types';

const ENTITLEMENT = 'pro';
const IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '';
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let pkgs: Partial<Record<PlanOffer['id'], PurchasesPackage>> = {};

const real: PurchasesAdapter = {
  async configure() {
    Purchases.setLogLevel(LOG_LEVEL.WARN);
    // MANUAL_ONLY: do not collect the IDFA/IDFV; we don't track.
    Purchases.configure({
      apiKey: IOS_KEY, storeKitVersion: STOREKIT_VERSION.STOREKIT_2,
      deviceIdentifierCollectionMode: DEVICE_IDENTIFIER_COLLECTION_MODE.MANUAL_ONLY,
    });
  },
  async isPro() {
    const info = await Purchases.getCustomerInfo();
    return !!info.entitlements.active[ENTITLEMENT];
  },
  async getOffers() {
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
        trialEligible: e?.status === 1 /* ELIGIBLE */,
        trialDescription: e?.description,
      });
    };
    add('yearly', cur.annual);
    add('monthly', cur.monthly);
    add('lifetime', cur.lifetime); // one-time purchase, never renews
    return out;
  },
  async purchase(id) {
    const p = pkgs[id];
    if (!p) return false;
    const { customerInfo } = await Purchases.purchasePackage(p);
    return !!customerInfo.entitlements.active[ENTITLEMENT];
  },
  async restore() {
    const info = await Purchases.restorePurchases();
    return !!info.entitlements.active[ENTITLEMENT];
  },
};

export const purchases: PurchasesAdapter = inExpoGo || !IOS_KEY ? mockAdapter : real;
