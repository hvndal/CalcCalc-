// Native modules have no jest implementation, so replace them.
const mockMem = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemAsync: async (k: string) => mockMem.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => { mockMem.set(k, v); },
    removeItemAsync: async (k: string) => { mockMem.delete(k); },
  },
}));
jest.mock('react-native-purchases', () => {
  const Purchases = {
    setLogLevel: jest.fn(),
    configure: jest.fn(),
    getCustomerInfo: jest.fn(async () => ({ entitlements: { active: {} } })),
    getOfferings: jest.fn(async () => ({ current: null })),
    purchasePackage: jest.fn(async () => ({ customerInfo: { entitlements: { active: { pro: {} } } } })),
    restorePurchases: jest.fn(async () => ({ entitlements: { active: {} } })),
    checkTrialOrIntroductoryPriceEligibility: jest.fn(async () => ({})),
  };
  return {
    __esModule: true,
    default: Purchases,
    LOG_LEVEL: { WARN: 'WARN' },
    STOREKIT_VERSION: { STOREKIT_2: 'STOREKIT_2' },
    DEVICE_IDENTIFIER_COLLECTION_MODE: { MANUAL_ONLY: 'MANUAL_ONLY' },
    INTRO_ELIGIBILITY_STATUS: {
      INTRO_ELIGIBILITY_STATUS_UNKNOWN: 0,
      INTRO_ELIGIBILITY_STATUS_INELIGIBLE: 1,
      INTRO_ELIGIBILITY_STATUS_ELIGIBLE: 2,
      INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS: 3,
    },
  };
});
