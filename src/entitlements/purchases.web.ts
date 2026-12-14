import { mockAdapter, unavailableAdapter } from './mock';
import type { PurchasesAdapter } from './types';

/**
 * The web build has no store. It uses the free mock only in development and in the screenshot
 * bundle (EXPO_PUBLIC_SHOT=1). Any other web build offers nothing and grants nothing.
 */
const dev = typeof __DEV__ !== 'undefined' && __DEV__;
const screenshot = process.env.EXPO_PUBLIC_SHOT === '1';
export const purchases: PurchasesAdapter = dev || screenshot ? mockAdapter : unavailableAdapter;
