import type { PlanOffer, PurchasesAdapter } from './types';

/** Used on web, in Expo Go and in jest — never talks to a store. Prices are placeholders. */
let pro = false;
export const mockAdapter: PurchasesAdapter = {
  async configure() {},
  async isPro() {
    return pro;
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
