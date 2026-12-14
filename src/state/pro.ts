import { create } from 'zustand';
import { purchases } from '../entitlements/purchases';
import { kvStorage } from './storage';

/** Last known Pro state, so a paying user who opens the app offline is still Pro. */
const CACHE_KEY = 'calccalc.pro.v1';

interface ProState {
  isPro: boolean;
  refresh: () => Promise<void>;
  setPro: (v: boolean) => void;
}

/** True once the store has answered at least once this launch. The cache only applies before that. */
let confirmed = false;
/** Counts purchases and restores. A launch check that started before one must not overwrite it. */
let manualSets = 0;

function remember(v: boolean) {
  Promise.resolve(kvStorage.setItem(CACHE_KEY, v ? '1' : '0')).catch(() => {});
}

export const usePro = create<ProState>((set) => ({
  isPro: false,
  setPro: (v) => {
    manualSets += 1;
    remember(v);
    set({ isPro: v });
  },
  refresh: async () => {
    const before = manualSets;
    try {
      const v = await purchases.isPro();
      if (manualSets !== before) return; // a purchase or restore answered while this check was in flight: it is newer
      confirmed = true;
      remember(v);
      set({ isPro: v });
    } catch {
      /* offline: keep the last known state (the cache, or this launch's answer) */
    }
  },
}));

/** Start from the cached answer, so the Pro features are not locked for a paying user while offline. */
Promise.resolve(kvStorage.getItem(CACHE_KEY))
  .then((raw: string | null) => {
    if (raw === '1' && !confirmed) usePro.setState({ isPro: true });
  })
  .catch(() => {});
