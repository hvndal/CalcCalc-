import type { PlanOffer, PurchasesAdapter } from './types';

/**
 * Used only in development, Expo Go and the screenshot build. It never talks to a store and grants
 * Pro for free, so it must never be selected in a release build. Prices are placeholders.
 */
let pro = false;
export const mockAdapter: PurchasesAdapter = {
  async configure() {},
  async isPro() {
    return pro;
  },
  async isReachable() {
    return true;
  },
  async getOffers(): Promise<PlanOffer[]> {
    return [
      { id: 'yearly', priceString: '$24.99', price: 24.99, trialEligible: false },
      { id: 'monthly', priceString: '$3.99', price: 3.99, trialEligible: false },
      { id: 'lifetime', priceString: '$39.99', price: 39.99, trialEligible: false },
    ];
  },
  async purchase() {
    pro = true;
    return true;
  },
  async restore() {
    return pro;
  },
};

/**
 * A release build with no store key: no prices, no purchase and no Pro. The paywall shows
 * "couldn't load prices". This is the only safe answer when the store cannot be configured.
 */
export const unavailableAdapter: PurchasesAdapter = {
  async configure() {},
  async isPro() {
    return false;
  },
  async isReachable() {
    return false;
  },
  async getOffers(): Promise<PlanOffer[]> {
    return [];
  },
  async purchase() {
    return false;
  },
  async restore() {
    return false;
  },
};
