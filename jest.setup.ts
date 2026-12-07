// Native modules have no jest implementation, so replace them.
const mockMem = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockMem.get(k) ?? null,
    setItem: async (k: string, v: string) => { mockMem.set(k, v); },
    removeItem: async (k: string) => { mockMem.delete(k); },
  },
}));
jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: { configure: jest.fn(), getOfferings: jest.fn(async () => ({ current: null })), restorePurchases: jest.fn(async () => ({ entitlements: { active: {} } })) },
}));
