export interface PlanOffer {
  id: 'monthly' | 'yearly' | 'lifetime';
  /** Localized billed price string straight from the store, e.g. "$3.99". */
  priceString: string;
  /** Price per period in the store currency, for savings maths only. */
  price: number;
  /** Only true when the store says this user is eligible for an intro/trial offer. */
  trialEligible: boolean;
  trialDescription?: string;
}

export interface PurchasesAdapter {
  configure(): Promise<void>;
  isPro(): Promise<boolean>;
  getOffers(): Promise<PlanOffer[]>;
  /** Has the store answered at all? False only when it cannot be reached (an offline or unconfigured store), not when no offer is set up. */
  isReachable(): Promise<boolean>;
  purchase(id: PlanOffer['id']): Promise<boolean>;
  restore(): Promise<boolean>;
}
