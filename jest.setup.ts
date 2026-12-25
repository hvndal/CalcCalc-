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
jest.mock('expo-iap', () => ({
  __esModule: true,
  initConnection: jest.fn(async () => true),
  fetchProducts: jest.fn(async () => []),
  getAvailablePurchases: jest.fn(async () => []),
  requestPurchase: jest.fn(async () => undefined),
  finishTransaction: jest.fn(async () => undefined),
  restorePurchases: jest.fn(async () => undefined),
  purchaseUpdatedListener: jest.fn(() => ({ remove: jest.fn() })),
  purchaseErrorListener: jest.fn(() => ({ remove: jest.fn() })),
}));
