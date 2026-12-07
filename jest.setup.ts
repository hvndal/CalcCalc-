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
jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: { configure: jest.fn(), getOfferings: jest.fn(async () => ({ current: null })), restorePurchases: jest.fn(async () => ({ entitlements: { active: {} } })) },
}));
