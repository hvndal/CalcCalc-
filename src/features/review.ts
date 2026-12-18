/**
 * When calcCalc may ask for an App Store rating. Pure rules, no native code: every clock and side effect is passed in,
 * so each rule is tested on its own (src/features/__tests__/review.test.ts).
 *
 * App Review Guideline 5.6.1 says an app asks for a rating with the system prompt (StoreKit), and does not filter who is
 * asked. So this module only decides WHEN to call the system prompt. There is no custom "do you like the app?" step in
 * front of it, nothing here reads how the person feels, and the Settings rows (rate, feedback) are offered to everyone
 * alike. See docs/REVIEW_PROMPT.md.
 */

export const REVIEW_RULES = {
  /** Valid answers (a "=" that gave a result, a purchase that went through) before the first ask. */
  minSuccesses: 6,
  /** ... that happened on at least this many different calendar days. */
  minDays: 2,
  /** Days between two asks. */
  minGapDays: 90,
  /** Asks in any 365 days. Apple shows the prompt at most 3 times in 365 days whatever the app does. */
  maxAsksPerYear: 3,
  /** The wait after the result lands; typing, an error or leaving the screen cancels it. */
  delayMs: 1500,
} as const;

export const DAY_MS = 24 * 60 * 60 * 1000;
const YEAR_DAYS = 365;
/** Day keys kept: only the count of different days matters, so the list is capped. */
const MAX_DAYS_KEPT = 14;

/** What is saved on the phone. Counters and dates only: nothing about what was calculated. */
export interface ReviewRecord {
  /** App launches in which the review logic was started (the first is the first session). */
  sessions: number;
  /** Valid results so far. */
  successes: number;
  /** Local calendar days (YYYY-MM-DD) on which a result happened, most recent last, capped. */
  days: string[];
  /** When the system prompt was requested (ms since epoch), within the last 365 days. */
  asks: number[];
}

export const EMPTY_REVIEW: ReviewRecord = { sessions: 0, successes: 0, days: [], asks: [] };

/** The local calendar day of a moment, as YYYY-MM-DD. */
export function dayKey(now: number): string {
  const d = new Date(now);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** A launch was counted. */
export function recordSession(r: ReviewRecord): ReviewRecord {
  return { ...r, sessions: r.sessions + 1 };
}

/** A valid result happened now. */
export function recordSuccess(r: ReviewRecord, now: number): ReviewRecord {
  const key = dayKey(now);
  const days = r.days.includes(key) ? r.days : [...r.days, key].slice(-MAX_DAYS_KEPT);
  return { ...r, successes: r.successes + 1, days };
}

/** Asks that still count (made within the last 365 days). */
export function recentAsks(asks: readonly number[], now: number): number[] {
  return asks.filter((t) => t <= now && now - t < YEAR_DAYS * DAY_MS);
}

/** The system prompt was requested now. Older asks fall away. */
export function recordAsk(r: ReviewRecord, now: number): ReviewRecord {
  return { ...r, asks: [...recentAsks(r.asks, now), now] };
}

/** Reads a saved value of unknown shape into a safe record (anything unreadable becomes the empty value). */
export function sanitizeRecord(saved: unknown): ReviewRecord {
  if (!saved || typeof saved !== 'object') return { ...EMPTY_REVIEW };
  const s = saved as Record<string, unknown>;
  const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const days = Array.isArray(s.days) ? s.days.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-MAX_DAYS_KEPT) : [];
  const asks = Array.isArray(s.asks) ? s.asks.filter((t): t is number => typeof t === 'number' && Number.isFinite(t)) : [];
  return { sessions: count(s.sessions), successes: count(s.successes), days, asks };
}

export type ReviewPlatform = 'ios' | 'android' | 'web' | (string & {});

export type ReviewDenial =
  | 'web'
  | 'first-session'
  | 'asked-this-session'
  | 'blocked'
  | 'too-few-results'
  | 'too-few-days'
  | 'too-soon'
  | 'yearly-cap';

export interface ReviewContext {
  record: ReviewRecord;
  now: number;
  platform: ReviewPlatform;
  /** An ask already happened in this launch. */
  askedThisSession: boolean;
  /** A sheet, the paywall or onboarding is open. */
  blocked: boolean;
}

/**
 * May the system prompt be requested now? Returns the first rule that says no, or null when it may.
 * It is only asked after a success moment: the caller never calls it on an error.
 */
export function reviewDenial(c: ReviewContext): ReviewDenial | null {
  if (c.platform === 'web') return 'web';
  if (c.record.sessions < 2) return 'first-session';
  if (c.askedThisSession) return 'asked-this-session';
  if (c.blocked) return 'blocked';
  if (c.record.successes < REVIEW_RULES.minSuccesses) return 'too-few-results';
  if (new Set(c.record.days).size < REVIEW_RULES.minDays) return 'too-few-days';
  const asks = recentAsks(c.record.asks, c.now);
  if (asks.length >= REVIEW_RULES.maxAsksPerYear) return 'yearly-cap';
  const last = c.record.asks.reduce((m, t) => (t <= c.now ? Math.max(m, t) : m), -Infinity);
  if (c.now - last < REVIEW_RULES.minGapDays * DAY_MS) return 'too-soon';
  return null;
}

/** Everything the prompter touches outside itself. */
export interface ReviewDeps {
  now: () => number;
  platform: ReviewPlatform;
  /** The saved counters are read (writing before that would overwrite them). */
  ready: () => boolean;
  get: () => ReviewRecord;
  set: (r: ReviewRecord) => void;
  /** A sheet, the paywall or onboarding is open. */
  isBlocked: () => boolean;
  /** The app is in the foreground. The system prompt only shows then, so an ask is neither made nor counted otherwise. Default: true. */
  isActive?: () => boolean;
  /** StoreReview.isAvailableAsync(): false on web, in TestFlight and where the system has no prompt. */
  isAvailable: () => Promise<boolean>;
  /** StoreReview.requestReview(): the system rating prompt. */
  request: () => Promise<void>;
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
}

export interface ReviewPrompter {
  /** Count this launch once; the first launch never asks. */
  beginSession: () => void;
  /** A valid result landed (a correct answer, a purchase that went through). Counts it and may schedule the ask. */
  success: () => void;
  /** The person kept typing, an error happened or the screen left: a waiting ask is dropped. */
  cancel: () => void;
}

export function createReviewPrompter(d: ReviewDeps): ReviewPrompter {
  let timer: unknown = null;
  let generation = 0;
  let sessionCounted = false;
  let askedThisSession = false;

  const context = (): ReviewContext => ({ record: d.get(), now: d.now(), platform: d.platform, askedThisSession, blocked: d.isBlocked() });
  const active = (): boolean => (d.isActive ? d.isActive() : true);

  const cancel = () => {
    generation += 1;
    if (timer !== null) d.clearTimer(timer);
    timer = null;
  };

  const fire = async () => {
    timer = null;
    const mine = generation;
    // the situation may have changed during the wait (a sheet opened): the rules are checked again
    if (reviewDenial(context())) return;
    let available = false;
    try { available = await d.isAvailable(); } catch { available = false; }
    // a key, an error or a screen change during that check cancels the ask
    // a request made while the app is not in the foreground does not show, so it is not made (and not counted)
    if (!available || mine !== generation || !active() || reviewDenial(context())) return;
    askedThisSession = true;
    d.set(recordAsk(d.get(), d.now())); // counted before the call: a crash must never lead to a second ask
    try { await d.request(); } catch { /* the system decides whether anything shows; nothing to do */ }
  };

  return {
    beginSession: () => {
      if (sessionCounted || !d.ready()) return;
      sessionCounted = true;
      d.set(recordSession(d.get()));
    },
    success: () => {
      if (!d.ready()) return;
      d.set(recordSuccess(d.get(), d.now()));
      cancel();
      if (reviewDenial(context())) return;
      timer = d.setTimer(() => { void fire(); }, REVIEW_RULES.delayMs);
    },
    cancel,
  };
}

/** True for an App Store web address. */
function isAppleStoreUrl(url: string): boolean {
  return /^https:\/\/(apps|itunes)\.apple\.com\//.test(url);
}

/**
 * The App Store page that opens on "write a review" (Apple's documented `action=write-review`), for the Settings row the
 * person taps themselves. `appStoreId` is the numeric App Store Connect id; `storeUrl` is the app config's store address.
 * null while neither is known: the row is then hidden.
 */
export function writeReviewUrl(appStoreId: string | null | undefined, storeUrl: string | null | undefined): string | null {
  const id = (appStoreId ?? '').trim().replace(/^id/i, '');
  if (/^\d{6,}$/.test(id)) return `https://apps.apple.com/app/id${id}?action=write-review`;
  const url = (storeUrl ?? '').trim();
  if (!url) return null;
  if (!isAppleStoreUrl(url)) return url;
  if (/[?&]action=write-review(&|$)/.test(url)) return url;
  return `${url}${url.includes('?') ? '&' : '?'}action=write-review`;
}

/** A private way to write to the developer: an email with only a subject. null (row hidden) unless the address looks like one. */
export function feedbackMailto(email: string | null | undefined, subject: string): string | null {
  const e = (email ?? '').trim();
  if (!/^[^\s@,;?&]+@[^\s@,;?&]+\.[^\s@,;?&]+$/.test(e)) return null;
  return `mailto:${e}?subject=${encodeURIComponent(subject)}`;
}
