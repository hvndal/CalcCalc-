/**
 * Restore Purchases, as one function used by the paywall and by Settings so both behave the same.
 * It takes what it needs as arguments (no store import), so it can be tested without the store.
 */
export type RestoreOutcome = 'restored' | 'nothing' | 'offline' | 'failed';

export interface RestoreDeps {
  /** Has the store answered at all (are there offers)? A boolean, or a check to run first. */
  reachable: boolean | (() => Promise<boolean>);
  restore: () => Promise<boolean>;
}

/** Message keys for the outcomes that need words. 'restored' has none here: each screen says it its own way. */
export const RESTORE_MESSAGE = {
  offline: 'paywall.offline',
  nothing: 'paywall.nothingToRestore',
  failed: 'paywall.restoreFailed',
} as const;

export async function runRestore(d: RestoreDeps): Promise<RestoreOutcome> {
  let reachable: boolean;
  try {
    reachable = typeof d.reachable === 'function' ? await d.reachable() : d.reachable;
  } catch {
    reachable = false;
  }
  // no answer from the store: do not report 'nothing to restore' for it
  if (!reachable) return 'offline';
  try {
    return (await d.restore()) ? 'restored' : 'nothing';
  } catch {
    return 'failed';
  }
}
