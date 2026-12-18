/**
 * Calendar dates and clock times, as exact integer arithmetic.
 *
 * Pure: no `Date`, no time zone, no "today" (a screen passes today in). A date is a proleptic Gregorian civil date
 * {y, m, d} with m in 1..12, years 1..9999. All counting goes through a day number (days since 1970-01-01), so DST
 * and the device's locale cannot change an answer.
 *
 * Rules that the screens must say out loud (see the i18n notes `dates.note.*`):
 *  - Month ends clamp. 31 Jan + 1 month = 28 Feb (29 in a leap year). Months and years are always added from the
 *    ORIGINAL date, so 31 Jan + 2 months = 31 Mar (it does not drift to 28 Mar through February).
 *  - A 29 Feb birthday is kept on 28 Feb in common years (so someone born 29 Feb 2000 turns 1 on 28 Feb 2001).
 *  - "Years, months, days" counts whole months from the earlier date (with the clamp above), and the days are what
 *    is left over. 31 Jan to 1 Mar (common year) is 1 month 1 day.
 *  - A time range that ends before it starts runs past midnight (22:00 to 06:00 is 8 h). Equal times are 0 min,
 *    unless the caller says a full day.
 */

export type DateErrorCode =
  | 'invalid-date' // text or fields are not a real calendar date
  | 'out-of-range' // outside years 1..9999
  | 'invalid-time' // text or fields are not a clock time
  | 'invalid-amount' // not a whole number, or absurdly large
  | 'order'; // the later one came first where that is not allowed

export type DateResult<T> = { ok: true; value: T } | { ok: false; code: DateErrorCode };
const ok = <T>(value: T): DateResult<T> => ({ ok: true, value });
const fail = (code: DateErrorCode): { ok: false; code: DateErrorCode } => ({ ok: false, code });

export interface Ymd { y: number; m: number; d: number }

export const MIN_YEAR = 1;
export const MAX_YEAR = 9999;
/** Largest count a caller may add (days, weeks, months or years). Keeps every sum a safe integer. */
export const MAX_AMOUNT = 3_650_000;

export const isLeapYear = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
export function daysInMonth(y: number, m: number): number {
  return m === 2 && isLeapYear(y) ? 29 : MONTH_DAYS[m - 1];
}

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n);

export function isValidYmd(v: Ymd): boolean {
  return isInt(v.y) && isInt(v.m) && isInt(v.d)
    && v.y >= MIN_YEAR && v.y <= MAX_YEAR && v.m >= 1 && v.m <= 12 && v.d >= 1 && v.d <= daysInMonth(v.y, v.m);
}

/** Days since 1970-01-01 (negative before). Howard Hinnant's days_from_civil. The date must be valid. */
export function dayNumber(v: Ymd): number {
  const y = v.m <= 2 ? v.y - 1 : v.y;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (v.m + (v.m > 2 ? -3 : 9)) + 2) / 5) + v.d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** The inverse of dayNumber. */
export function fromDayNumber(n: number): Ymd {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d };
}

const MIN_DAY = dayNumber({ y: MIN_YEAR, m: 1, d: 1 });
const MAX_DAY = dayNumber({ y: MAX_YEAR, m: 12, d: 31 });

/** 0 = Sunday ... 6 = Saturday. The date must be valid. */
export function weekday(v: Ymd): number {
  return (((dayNumber(v) + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday
}

export const compareYmd = (a: Ymd, b: Ymd): -1 | 0 | 1 => {
  const x = dayNumber(a), y = dayNumber(b);
  return x < y ? -1 : x > y ? 1 : 0;
};

/** "2026-12-18" (also "2026-1-5"). Nothing else: a screen that has pickers builds the fields itself. */
export function parseYmd(text: string): DateResult<Ymd> {
  const m = /^\s*(\d{1,4})-(\d{1,2})-(\d{1,2})\s*$/.exec(text);
  if (!m) return fail('invalid-date');
  const v = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  if (v.y < MIN_YEAR) return fail('out-of-range');
  return isValidYmd(v) ? ok(v) : fail('invalid-date');
}

export const formatYmd = (v: Ymd): string =>
  `${String(v.y).padStart(4, '0')}-${String(v.m).padStart(2, '0')}-${String(v.d).padStart(2, '0')}`;

/** Signed days from a to b (b minus a). Both must be valid dates. */
export const daysBetween = (a: Ymd, b: Ymd): number => dayNumber(b) - dayNumber(a);

const fromDay = (n: number): DateResult<Ymd> => (n < MIN_DAY || n > MAX_DAY ? fail('out-of-range') : ok(fromDayNumber(n)));

export function addDays(v: Ymd, n: number): DateResult<Ymd> {
  if (!isValidYmd(v)) return fail('invalid-date');
  if (!isInt(n) || Math.abs(n) > MAX_AMOUNT * 7) return fail('invalid-amount');
  return fromDay(dayNumber(v) + n);
}

export const addWeeks = (v: Ymd, n: number): DateResult<Ymd> => (isInt(n) ? addDays(v, n * 7) : fail('invalid-amount'));

/** Adds (or, negative, subtracts) whole months; the day clamps to the end of a shorter month. */
export function addMonths(v: Ymd, n: number): DateResult<Ymd> {
  if (!isValidYmd(v)) return fail('invalid-date');
  if (!isInt(n) || Math.abs(n) > MAX_AMOUNT) return fail('invalid-amount');
  const total = v.y * 12 + (v.m - 1) + n;
  const y = Math.floor(total / 12);
  const m = total - y * 12 + 1;
  if (y < MIN_YEAR || y > MAX_YEAR) return fail('out-of-range');
  return ok({ y, m, d: Math.min(v.d, daysInMonth(y, m)) });
}

export const addYears = (v: Ymd, n: number): DateResult<Ymd> => (isInt(n) && Math.abs(n) <= MAX_AMOUNT ? addMonths(v, n * 12) : fail('invalid-amount'));

export interface DateOffset { years?: number; months?: number; weeks?: number; days?: number }

/**
 * Date plus or minus a mix of years, months, weeks and days. Years and months go first (as one month count, from the
 * original date, with the month-end clamp), then weeks and days. `sign` -1 subtracts every part.
 */
export function addToDate(v: Ymd, offset: DateOffset, sign: 1 | -1 = 1): DateResult<Ymd> {
  const { years = 0, months = 0, weeks = 0, days = 0 } = offset;
  for (const n of [years, months, weeks, days]) if (!isInt(n)) return fail('invalid-amount');
  if (Math.abs(years) > MAX_AMOUNT || Math.abs(months) > MAX_AMOUNT) return fail('invalid-amount');
  const step = addMonths(v, sign * (years * 12 + months));
  if (!step.ok) return step;
  if (Math.abs(weeks) > MAX_AMOUNT || Math.abs(days) > MAX_AMOUNT) return fail('invalid-amount');
  return addDays(step.value, sign * (weeks * 7 + days));
}

export interface CalendarSpan {
  /** true when the first date is after the second (the span is then measured from the earlier one). */
  reversed: boolean;
  /** Whole days between the two dates (never negative). */
  totalDays: number;
  years: number;
  months: number;
  days: number;
  /** All whole months (years * 12 + months). */
  totalMonths: number;
  /** totalDays as weeks and the days left over. */
  weeks: number;
  weekDays: number;
}

/** Years, months and days between two dates, in either order; see the rules at the top of this file. */
export function calendarSpan(a: Ymd, b: Ymd): DateResult<CalendarSpan> {
  if (!isValidYmd(a) || !isValidYmd(b)) return fail('invalid-date');
  const reversed = compareYmd(a, b) > 0;
  const [from, to] = reversed ? [b, a] : [a, b];
  let totalMonths = (to.y - from.y) * 12 + (to.m - from.m);
  let anchor = addMonths(from, totalMonths);
  if (!anchor.ok || compareYmd(anchor.value, to) > 0) {
    totalMonths -= 1;
    anchor = addMonths(from, totalMonths);
  }
  if (!anchor.ok) return anchor;
  const totalDays = daysBetween(from, to);
  return ok({
    reversed,
    totalDays,
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    days: daysBetween(anchor.value, to),
    totalMonths,
    weeks: Math.floor(totalDays / 7),
    weekDays: totalDays % 7,
  });
}

export interface Age {
  years: number;
  months: number;
  days: number;
  totalMonths: number;
  totalDays: number;
  totalWeeks: number;
  isBirthday: boolean;
  /** The next birthday on or after `on` (today, when it is the birthday), and the days until it. null only past year 9999. */
  nextBirthday: Ymd | null;
  daysUntilBirthday: number | null;
  /** The weekday (0 = Sunday) the person was born on. */
  bornOn: number;
}

/** Age on a given day. `on` must not be before the birth date. */
export function ageOn(birth: Ymd, on: Ymd): DateResult<Age> {
  if (!isValidYmd(birth) || !isValidYmd(on)) return fail('invalid-date');
  if (compareYmd(birth, on) > 0) return fail('order');
  const span = calendarSpan(birth, on);
  if (!span.ok) return span;
  const s = span.value;
  const isBirthday = s.totalDays > 0 && s.months === 0 && s.days === 0;
  // the anniversary after the last whole year (or today's, when today is one)
  const next = addYears(birth, s.years + (isBirthday ? 0 : 1));
  return ok({
    years: s.years,
    months: s.months,
    days: s.days,
    totalMonths: s.totalMonths,
    totalDays: s.totalDays,
    totalWeeks: s.weeks,
    isBirthday,
    nextBirthday: next.ok ? next.value : null,
    daysUntilBirthday: next.ok ? daysBetween(on, next.value) : null,
    bornOn: weekday(birth),
  });
}

// ---------------------------------------------------------------------------------------------
// clock times

/** Minutes since midnight, 0..1439. */
export type Minutes = number;
export const MINUTES_PER_DAY = 1440;

/** "9:30", "09:30", "21:05", "9:30 pm", "9:30pm", "12:00 am". 24 h needs no suffix; 12 h needs hours 1..12. */
export function parseTime(text: string): DateResult<Minutes> {
  const m = /^\s*(\d{1,2}):(\d{2})\s*([ap]\.?m\.?)?\s*$/i.exec(text);
  if (!m) return fail('invalid-time');
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (min > 59) return fail('invalid-time');
  if (m[3]) {
    if (h < 1 || h > 12) return fail('invalid-time');
    h = (h % 12) + (m[3][0].toLowerCase() === 'p' ? 12 : 0);
  } else if (h > 23) return fail('invalid-time');
  return ok(h * 60 + min);
}

export function formatTime(minutes: Minutes): string {
  const t = ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export interface TimeSpan {
  /** Minutes from start to end (before the break). */
  totalMinutes: number;
  /** Minutes after taking the break off. */
  workedMinutes: number;
  hours: number;
  minutes: number;
  /** workedMinutes as whole hours and the minutes left. */
  workedHours: number;
  workedRemainder: number;
  crossedMidnight: boolean;
}

const splitMinutes = (n: number): [number, number] => [Math.floor(n / 60), n % 60];

/** Time from `start` to `end`, wrapping past midnight when end is earlier. Equal times are 0 unless `fullDayWhenEqual`. */
export function timeBetween(
  start: Minutes,
  end: Minutes,
  opts: { breakMinutes?: number; fullDayWhenEqual?: boolean } = {},
): DateResult<TimeSpan> {
  for (const t of [start, end]) if (!isInt(t) || t < 0 || t >= MINUTES_PER_DAY) return fail('invalid-time');
  const brk = opts.breakMinutes ?? 0;
  if (!isInt(brk) || brk < 0) return fail('invalid-amount');
  let total = end - start;
  let crossed = false;
  if (total < 0 || (total === 0 && opts.fullDayWhenEqual)) { total += MINUTES_PER_DAY; crossed = true; }
  if (brk > total) return fail('invalid-amount');
  const [hours, minutes] = splitMinutes(total);
  const [workedHours, workedRemainder] = splitMinutes(total - brk);
  return ok({ totalMinutes: total, workedMinutes: total - brk, hours, minutes, workedHours, workedRemainder, crossedMidnight: crossed });
}

export interface DateTime { date: Ymd; minutes: Minutes }

/** Minutes from one date and time to a later one (any number of days apart). */
export function minutesBetweenDateTimes(a: DateTime, b: DateTime): DateResult<{ totalMinutes: number; days: number; hours: number; minutes: number }> {
  if (!isValidYmd(a.date) || !isValidYmd(b.date)) return fail('invalid-date');
  for (const t of [a.minutes, b.minutes]) if (!isInt(t) || t < 0 || t >= MINUTES_PER_DAY) return fail('invalid-time');
  const total = daysBetween(a.date, b.date) * MINUTES_PER_DAY + (b.minutes - a.minutes);
  if (total < 0) return fail('order');
  const days = Math.floor(total / MINUTES_PER_DAY);
  const [hours, minutes] = splitMinutes(total - days * MINUTES_PER_DAY);
  return ok({ totalMinutes: total, days, hours, minutes });
}
