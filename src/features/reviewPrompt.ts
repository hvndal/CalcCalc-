import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { usePathname } from 'expo-router';
import * as StoreReview from 'expo-store-review';
import { APP_STORE_ID, SUPPORT_EMAIL } from '../config';
import { useReviewStore } from '../state/review';
import { createReviewPrompter, feedbackMailto, writeReviewUrl, type ReviewPrompter } from './review';
import { isReviewBlocked, useReviewBlocker } from './reviewBlock';

/** The one prompter of the app, wired to the saved counters and to the system rating prompt. */
const prompter: ReviewPrompter = createReviewPrompter({
  now: () => Date.now(),
  platform: Platform.OS,
  ready: () => useReviewStore.getState().hydrated,
  get: () => {
    const { sessions, successes, days, asks } = useReviewStore.getState();
    return { sessions, successes, days, asks };
  },
  set: (r) => useReviewStore.getState().replace(r),
  isBlocked: isReviewBlocked,
  isActive: () => AppState.currentState === 'active',
  isAvailable: () => (Platform.OS === 'web' ? Promise.resolve(false) : StoreReview.isAvailableAsync()),
  request: () => StoreReview.requestReview(),
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
});

/** A valid result landed. Any screen may call this (a correct answer, a purchase that went through); never on an error. */
export function reviewSuccess(): void {
  prompter.success();
}

/** The person kept typing, something failed or the screen is leaving: a waiting ask is dropped. */
export function reviewCancel(): void {
  prompter.cancel();
}

/** Routes that are a full-screen takeover: nothing is asked while one is on top. */
const BLOCKING_ROUTES = ['/paywall', '/onboarding'];

/**
 * Put this in a screen that reports successes. It counts the launch (once the saved counters are read), holds the ask
 * back while the paywall or onboarding is on top, and drops a waiting ask when the screen goes away.
 */
export function useReviewPrompt(): { success: () => void; cancel: () => void } {
  const hydrated = useReviewStore((s) => s.hydrated);
  const path = usePathname();
  useReviewBlocker(BLOCKING_ROUTES.some((r) => path === r || path.startsWith(`${r}/`)));
  useEffect(() => { if (hydrated) prompter.beginSession(); }, [hydrated]);
  useEffect(() => reviewCancel, []);
  // leaving the foreground (the app switcher, a call, a system sheet) drops a waiting ask: the system prompt shows only in the foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => { if (state !== 'active') reviewCancel(); });
    return () => sub.remove();
  }, []);
  return { success: reviewSuccess, cancel: reviewCancel };
}

/** The Settings link to write a review on the App Store, or null (row hidden) while the app's store id is unknown. */
export function reviewLink(): string | null {
  if (Platform.OS === 'web') return null;
  return writeReviewUrl(APP_STORE_ID, StoreReview.storeUrl());
}

/** The Settings link for private feedback, or null (row hidden) while no support email is configured. */
export function feedbackLink(subject: string): string | null {
  return feedbackMailto(SUPPORT_EMAIL, subject);
}
