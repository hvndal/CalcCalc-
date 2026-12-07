import { create } from 'zustand';
import { purchases } from '../entitlements/purchases';

interface ProState {
  isPro: boolean;
  refresh: () => Promise<void>;
  setPro: (v: boolean) => void;
}

export const usePro = create<ProState>((set) => ({
  isPro: false,
  setPro: (v) => set({ isPro: v }),
  refresh: async () => {
    try {
      set({ isPro: await purchases.isPro() });
    } catch {
      /* offline: keep last known state */
    }
  },
}));
