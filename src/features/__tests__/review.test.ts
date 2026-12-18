import {
  DAY_MS, EMPTY_REVIEW, REVIEW_RULES, createReviewPrompter, dayKey, feedbackMailto, recentAsks, recordAsk, recordSession,
  recordSuccess, reviewDenial, sanitizeRecord, writeReviewUrl, type ReviewDeps, type ReviewRecord,
} from '../review';
import { isReviewBlocked, resetReviewBlockers } from '../reviewBlock';

const D0 = new Date(2026, 5, 1, 12, 0, 0).getTime(); // a fixed local noon

/** A record that passes every rule at `now`. */
const ready = (over: Partial<ReviewRecord> = {}): ReviewRecord => ({ sessions: 3, successes: 6, days: ['2026-05-30', '2026-06-01'], asks: [], ...over });
const ctx = (over: Partial<Parameters<typeof reviewDenial>[0]> = {}) => ({ record: ready(), now: D0, platform: 'ios', askedThisSession: false, blocked: false, ...over });

describe('the rules', () => {
  it('asks when every rule is met', () => {
    expect(reviewDenial(ctx())).toBeNull();
  });
  it('never on web', () => {
    expect(reviewDenial(ctx({ platform: 'web' }))).toBe('web');
  });
  it('never in the first session', () => {
    expect(reviewDenial(ctx({ record: ready({ sessions: 1 }) }))).toBe('first-session');
    expect(reviewDenial(ctx({ record: ready({ sessions: 0 }) }))).toBe('first-session');
    expect(reviewDenial(ctx({ record: ready({ sessions: 2 }) }))).toBeNull();
  });
  it('at most once per session', () => {
    expect(reviewDenial(ctx({ askedThisSession: true }))).toBe('asked-this-session');
  });
  it('never while a sheet, the paywall or onboarding is open', () => {
    expect(reviewDenial(ctx({ blocked: true }))).toBe('blocked');
  });
  it('needs at least 6 valid results', () => {
    expect(reviewDenial(ctx({ record: ready({ successes: 5 }) }))).toBe('too-few-results');
    expect(reviewDenial(ctx({ record: ready({ successes: REVIEW_RULES.minSuccesses }) }))).toBeNull();
  });
  it('needs those results on at least 2 different days', () => {
    expect(reviewDenial(ctx({ record: ready({ days: ['2026-06-01'] }) }))).toBe('too-few-days');
    expect(reviewDenial(ctx({ record: ready({ days: ['2026-06-01', '2026-06-01'] }) }))).toBe('too-few-days');
    expect(reviewDenial(ctx({ record: ready({ days: [] }) }))).toBe('too-few-days');
  });
  it('waits 90 days after an ask', () => {
    expect(reviewDenial(ctx({ record: ready({ asks: [D0 - 89 * DAY_MS] }) }))).toBe('too-soon');
    expect(reviewDenial(ctx({ record: ready({ asks: [D0 - 90 * DAY_MS] }) }))).toBeNull();
    expect(reviewDenial(ctx({ record: ready({ asks: [D0 - 200 * DAY_MS, D0 - 91 * DAY_MS] }) }))).toBeNull();
  });
  it('at most 3 asks in 365 days', () => {
    const three = [D0 - 300 * DAY_MS, D0 - 200 * DAY_MS, D0 - 100 * DAY_MS];
    expect(reviewDenial(ctx({ record: ready({ asks: three }) }))).toBe('yearly-cap');
    // the oldest falls out of the 365-day window
    expect(reviewDenial(ctx({ record: ready({ asks: [D0 - 366 * DAY_MS, D0 - 200 * DAY_MS, D0 - 100 * DAY_MS] }) }))).toBeNull();
    expect(reviewDenial(ctx({ record: ready({ asks: [D0 - 300 * DAY_MS, D0 - 200 * DAY_MS] }) }))).toBeNull();
  });
});

describe('the counters', () => {
  it('counts a day once and a result every time', () => {
    let r = recordSuccess(EMPTY_REVIEW, D0);
    r = recordSuccess(r, D0 + 1000);
    expect(r.successes).toBe(2);
    expect(r.days).toEqual([dayKey(D0)]);
    r = recordSuccess(r, D0 + DAY_MS);
    expect(r.days).toHaveLength(2);
  });
  it('dayKey is the local calendar day', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05');
    expect(dayKey(new Date(2026, 0, 6, 0, 1).getTime())).toBe('2026-01-06');
  });
  it('keeps only the recent days and drops old asks', () => {
    let r = EMPTY_REVIEW;
    for (let i = 0; i < 30; i++) r = recordSuccess(r, D0 + i * DAY_MS);
    expect(r.days.length).toBeLessThanOrEqual(14);
    expect(recordAsk({ ...EMPTY_REVIEW, asks: [D0 - 400 * DAY_MS] }, D0).asks).toEqual([D0]);
    expect(recentAsks([D0 + 5, D0 - 1], D0)).toEqual([D0 - 1]);
  });
  it('counts a session', () => {
    expect(recordSession(EMPTY_REVIEW).sessions).toBe(1);
  });
  it('reads junk safely', () => {
    expect(sanitizeRecord(null)).toEqual(EMPTY_REVIEW);
    expect(sanitizeRecord('x')).toEqual(EMPTY_REVIEW);
    expect(sanitizeRecord({ sessions: -1, successes: 'a', days: ['nope', '2026-01-01', 4], asks: [1, 'x', NaN] })).toEqual({ sessions: 0, successes: 0, days: ['2026-01-01'], asks: [1] });
    expect(sanitizeRecord({ sessions: 2.7, successes: 9 })).toMatchObject({ sessions: 2, successes: 9 });
  });
});

/** A prompter on a fake clock and fake timers, with the system prompt recorded. */
function setup(over: Partial<ReviewDeps> = {}, start: ReviewRecord = ready({ successes: 5, days: ['2026-05-30'] })) {
  let now = D0;
  let record = start;
  let nextId = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const request = jest.fn(async () => undefined);
  const deps: ReviewDeps = {
    now: () => now, platform: 'ios', ready: () => true, get: () => record, set: (r) => { record = r; },
    isBlocked: () => false, isAvailable: async () => true, request,
    setTimer: (fn, ms) => { const id = nextId++; timers.set(id, { at: now + ms, fn }); return id; },
    clearTimer: (h) => { timers.delete(h as number); },
    ...over,
  };
  const p = createReviewPrompter(deps);
  /** Move the clock and run the timers that are due. */
  const advance = async (ms: number) => {
    now += ms;
    for (const [id, t] of [...timers]) if (t.at <= now) { timers.delete(id); t.fn(); }
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  return { p, request, advance, record: () => record, pending: () => timers.size, setNow: (n: number) => { now = n; } };
}

describe('the prompter', () => {
  it('asks the system prompt about 1.5 s after the result that completes the rules', async () => {
    const s = setup();
    s.p.success(); // the 6th result, on a second day
    expect(s.pending()).toBe(1);
    await s.advance(REVIEW_RULES.delayMs - 1);
    expect(s.request).not.toHaveBeenCalled();
    await s.advance(1);
    expect(s.request).toHaveBeenCalledTimes(1);
    expect(s.record().asks).toEqual([D0 + REVIEW_RULES.delayMs]);
  });
  it('asks nothing and counts nothing while the app is not in the foreground', async () => {
    let active = false;
    const s = setup({ isActive: () => active });
    s.p.success(); // the 6th result, on a second day
    await s.advance(REVIEW_RULES.delayMs);
    expect(s.request).not.toHaveBeenCalled();
    expect(s.record().asks).toEqual([]);
    active = true;
    s.p.success();
    await s.advance(REVIEW_RULES.delayMs);
    expect(s.request).toHaveBeenCalledTimes(1);
    expect(s.record().asks).toHaveLength(1);
  });
  it('is cancelled when the person keeps typing, or an error happens', async () => {
    const s = setup();
    s.p.success();
    await s.advance(1000);
    s.p.cancel();
    await s.advance(5000);
    expect(s.request).not.toHaveBeenCalled();
    expect(s.pending()).toBe(0);
  });
  it('a new result restarts the wait instead of stacking asks', async () => {
    const s = setup();
    s.p.success();
    await s.advance(1000);
    s.p.success();
    await s.advance(1000);
    expect(s.request).not.toHaveBeenCalled();
    await s.advance(600);
    expect(s.request).toHaveBeenCalledTimes(1);
  });
  it('asks at most once per session, even after more results', async () => {
    const s = setup();
    s.p.success();
    await s.advance(2000);
    s.p.success();
    await s.advance(2000);
    expect(s.request).toHaveBeenCalledTimes(1);
  });
  it('does not ask before the rules are met (too few results / one day)', async () => {
    const few = setup({}, ready({ successes: 2, days: ['2026-05-30'] }));
    few.p.success();
    expect(few.pending()).toBe(0);
    const oneDay = setup({}, ready({ successes: 9, days: [dayKey(D0)] }));
    oneDay.p.success();
    expect(oneDay.pending()).toBe(0);
  });
  it('never in the first session, however many results', async () => {
    const s = setup({}, ready({ sessions: 1, successes: 20 }));
    s.p.success();
    await s.advance(5000);
    expect(s.request).not.toHaveBeenCalled();
  });
  it('counts the session once; the first launch never asks and the second may', async () => {
    const s = setup({}, { ...EMPTY_REVIEW, successes: 5, days: ['2026-05-30'] });
    s.p.beginSession();
    s.p.beginSession();
    expect(s.record().sessions).toBe(1);
    s.p.success();
    await s.advance(2000);
    expect(s.request).not.toHaveBeenCalled();
    const second = setup({}, { sessions: 1, successes: 5, days: ['2026-05-30'], asks: [] });
    second.p.beginSession();
    expect(second.record().sessions).toBe(2);
    second.p.success();
    await second.advance(2000);
    expect(second.request).toHaveBeenCalledTimes(1);
  });
  it('checks again at the end of the wait: a sheet that opened in between stops it', async () => {
    let blocked = false;
    const s = setup({ isBlocked: () => blocked });
    s.p.success();
    blocked = true; // a sheet opens during the 1.5 s
    await s.advance(2000);
    expect(s.request).not.toHaveBeenCalled();
  });
  it('does not even wait while something is open', () => {
    const s = setup({ isBlocked: () => true });
    s.p.success();
    expect(s.pending()).toBe(0);
  });
  it('is a no-op on web and where the system has no prompt (isAvailableAsync false)', async () => {
    const web = setup({ platform: 'web' });
    web.p.success();
    await web.advance(3000);
    expect(web.request).not.toHaveBeenCalled();
    const none = setup({ isAvailable: async () => false });
    none.p.success();
    await none.advance(3000);
    expect(none.request).not.toHaveBeenCalled();
    expect(none.record().asks).toEqual([]);
  });
  it('a cancel during the availability check still stops it', async () => {
    let release: (v: boolean) => void = () => undefined;
    const s = setup({ isAvailable: () => new Promise<boolean>((r) => { release = r; }) });
    s.p.success();
    await s.advance(REVIEW_RULES.delayMs);
    s.p.cancel();
    release(true);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(s.request).not.toHaveBeenCalled();
  });
  it('waits 90 days and stops at 3 asks in a year (across launches)', async () => {
    const s = setup({}, ready({ asks: [D0 - 30 * DAY_MS] }));
    s.p.success();
    expect(s.pending()).toBe(0);
    const capped = setup({}, ready({ asks: [D0 - 300 * DAY_MS, D0 - 200 * DAY_MS, D0 - 100 * DAY_MS] }));
    capped.p.success();
    expect(capped.pending()).toBe(0);
    const ok = setup({}, ready({ asks: [D0 - 300 * DAY_MS, D0 - 100 * DAY_MS] }));
    ok.p.success();
    expect(ok.pending()).toBe(1);
  });
  it('waits for the saved counters to be read, so a read never loses them', () => {
    const s = setup({ ready: () => false });
    s.p.success();
    s.p.beginSession();
    expect(s.pending()).toBe(0);
    expect(s.record().successes).toBe(5);
    expect(s.record().sessions).toBe(3);
  });
  it('a failing system call does not throw and the ask stays counted', async () => {
    const s = setup({ request: async () => { throw new Error('no'); } });
    s.p.success();
    await s.advance(2000);
    expect(s.record().asks).toHaveLength(1);
  });
});

describe('the open-thing block', () => {
  it('starts clear', () => {
    resetReviewBlockers();
    expect(isReviewBlocked()).toBe(false);
  });
});

describe('the Settings links', () => {
  it('the review link needs an App Store id or a store address; otherwise the row is hidden', () => {
    expect(writeReviewUrl('', null)).toBeNull();
    expect(writeReviewUrl(undefined, undefined)).toBeNull();
    expect(writeReviewUrl('abc', null)).toBeNull();
    expect(writeReviewUrl('1234567890', null)).toBe('https://apps.apple.com/app/id1234567890?action=write-review');
    expect(writeReviewUrl('id1234567890', null)).toBe('https://apps.apple.com/app/id1234567890?action=write-review');
    expect(writeReviewUrl('', 'https://apps.apple.com/app/id123456789')).toBe('https://apps.apple.com/app/id123456789?action=write-review');
    expect(writeReviewUrl('', 'https://apps.apple.com/app/id123456789?l=en')).toBe('https://apps.apple.com/app/id123456789?l=en&action=write-review');
    expect(writeReviewUrl('', 'https://apps.apple.com/app/id123456789?action=write-review')).toBe('https://apps.apple.com/app/id123456789?action=write-review');
  });
  it('the feedback link is a private email with only a subject; no address, no row', () => {
    expect(feedbackMailto('', 'x')).toBeNull();
    expect(feedbackMailto(undefined, 'x')).toBeNull();
    expect(feedbackMailto('not an email', 'x')).toBeNull();
    expect(feedbackMailto('a@b.co?bcc=evil@x.io', 'x')).toBeNull();
    expect(feedbackMailto('help@example.org', 'calcCalc feedback')).toBe('mailto:help@example.org?subject=calcCalc%20feedback');
  });
});
