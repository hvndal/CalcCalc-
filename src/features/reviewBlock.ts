import { useEffect } from 'react';

/**
 * What is open on top of a screen, for the review rules: the system rating prompt is never asked while something like a
 * sheet, the paywall or onboarding is showing. Each open thing holds one count; the prompt waits until all are gone.
 */
let open = 0;

export function isReviewBlocked(): boolean {
  return open > 0;
}

/** Hold the block while `active` is true (and release it when the component goes away). */
export function useReviewBlocker(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    open += 1;
    return () => { open = Math.max(0, open - 1); };
  }, [active]);
}

/** For tests. */
export function resetReviewBlockers(): void {
  open = 0;
}
