/**
 * The dates screen's logic, pure: reading what was typed, and the numbers and steps behind each result.
 * The arithmetic itself is src/engine/dates.ts; this file only reads fields and lays out the working so the
 * screen can print it. No React, no `Date` except in `todayYmd`, which takes the clock as an argument.
 */
import {
  addDays, addMonths, addToDate, addYears, ageOn, calendarSpan, formatTime, isValidYmd, MAX_AMOUNT, MINUTES_PER_DAY,
  parseTime, timeBetween, weekday, type Age, type CalendarSpan, type DateOffset, type Minutes, type TimeSpan, type Ymd,
} from '../../engine/dates';

/** A date as three fields of text (month, day, year), the way it is typed. */
export interface DateFields { m: string; d: string; y: string }
export const EMPTY_DATE: DateFields = { m: '', d: '', y: '' };

/** Today in the person's own calendar. Local fields only: `toISOString` is the UTC day and is wrong on a US evening. */
export const todayYmd = (now: Date = new Date()): Ymd => ({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() });

export const fieldsOf = (v: Ymd): DateFields => ({ m: String(v.m), d: String(v.d), y: String(v.y).padStart(4, '0') });

const DIGITS = /^\d+$/;

/** The date typed in the three fields, or null when any is blank or they are not a real date. The year takes four digits. */
export function readDate(f: DateFields): Ymd | null {
  const m = f.m.trim(), d = f.d.trim(), y = f.y.trim();
  if (!DIGITS.test(m) || !DIGITS.test(d) || !DIGITS.test(y) || y.length !== 4 || m.length > 2 || d.length > 2) return null;
  const v = { y: Number(y), m: Number(m), d: Number(d) };
  return v.y >= 1 && isValidYmd(v) ? v : null;
}

/** Something has been typed in a date but it does not read as a date yet. */
export const dateTyped = (f: DateFields): boolean => !!(f.m.trim() || f.d.trim() || f.y.trim());
export const dateInvalid = (f: DateFields): boolean => dateTyped(f) && readDate(f) === null;

/** A whole number of days, weeks, months or years; blank is 0; anything else (a letter, a decimal) is null. */
export function readCount(text: string): number | null {
  const s = text.trim();
  if (!s) return 0;
  if (!DIGITS.test(s) || s.length > 7) return null;
  const n = Number(s);
  return n <= MAX_AMOUNT ? n : null;
}

// ---------------------------------------------------------------------------------------------
// days between

export interface Between {
  span: CalendarSpan;
  /** The earlier and the later date, whichever way round they were typed. */
  from: Ymd;
  to: Ymd;
  /** The earlier date plus the whole months of the span, and the days left over from there to the later date. */
  anchor: Ymd;
  weekdayFrom: number;
  weekdayTo: number;
}

export function between(a: Ymd, b: Ymd): Between | null {
  const r = calendarSpan(a, b);
  if (!r.ok) return null;
  const span = r.value;
  const [from, to] = span.reversed ? [b, a] : [a, b];
  const anchor = addMonths(from, span.totalMonths);
  if (!anchor.ok) return null;
  return { span, from, to, anchor: anchor.value, weekdayFrom: weekday(from), weekdayTo: weekday(to) };
}

// ---------------------------------------------------------------------------------------------
// add or take away

export interface AddStep {
  kind: 'months' | 'days';
  /** Signed: negative when taking away. */
  amount: number;
  from: Ymd;
  to: Ymd;
}

export interface Added {
  result: Ymd;
  weekday: number;
  steps: AddStep[];
  /** A month-end date moved to the last day of a shorter month. */
  clamped: boolean;
}

/**
 * Start date plus or minus years, months, weeks and days: months first (years as 12 months each, from the original date),
 * then days (weeks as 7). The steps are exactly what `addToDate` does, shown one at a time.
 */
export function added(start: Ymd, offset: DateOffset, sign: 1 | -1): Added | null {
  const { years = 0, months = 0, weeks = 0, days = 0 } = offset;
  const total = addToDate(start, offset, sign);
  if (!total.ok) return null;
  const steps: AddStep[] = [];
  let cur = start;
  const monthCount = sign * (years * 12 + months);
  if (monthCount !== 0) {
    const r = addMonths(cur, monthCount);
    if (!r.ok) return null;
    steps.push({ kind: 'months', amount: monthCount, from: cur, to: r.value });
    cur = r.value;
  }
  const dayCount = sign * (weeks * 7 + days);
  if (dayCount !== 0) {
    const r = addDays(cur, dayCount);
    if (!r.ok) return null;
    steps.push({ kind: 'days', amount: dayCount, from: cur, to: r.value });
    cur = r.value;
  }
  const monthStep = steps.find((s) => s.kind === 'months');
  return { result: total.value, weekday: weekday(total.value), steps, clamped: !!monthStep && monthStep.to.d !== start.d };
}

// ---------------------------------------------------------------------------------------------
// age

export interface AgeView {
  age: Age;
  /** Birth date plus the whole years, then plus the whole months: the working of the age. */
  afterYears: Ymd;
  afterMonths: Ymd;
  leapBirthday: boolean;
  nextWeekday: number | null;
}

export function ageView(birth: Ymd, on: Ymd): AgeView | 'order' | null {
  const r = ageOn(birth, on);
  if (!r.ok) return r.code === 'order' ? 'order' : null;
  const age = r.value;
  const y = addYears(birth, age.years);
  const m = addMonths(birth, age.years * 12 + age.months);
  if (!y.ok || !m.ok) return null;
  return {
    age,
    afterYears: y.value,
    afterMonths: m.value,
    leapBirthday: birth.m === 2 && birth.d === 29,
    nextWeekday: age.nextBirthday ? weekday(age.nextBirthday) : null,
  };
}

// ---------------------------------------------------------------------------------------------
// clock times

/** A clock time as typed: hour and minute, and (on a 12-hour clock) which half of the day. */
export interface TimeFields { h: string; m: string; pm: boolean }

/** The time typed, as minutes after midnight, or null. Blank minutes mean :00. On a 12-hour clock the hour is 1 to 12. */
export function readClock(f: TimeFields, h24: boolean): Minutes | null {
  const h = f.h.trim();
  const m = f.m.trim() || '0';
  if (!DIGITS.test(h) || !DIGITS.test(m) || h.length > 2 || m.length > 2) return null;
  const text = `${h}:${m.padStart(2, '0')}${h24 ? '' : f.pm ? ' pm' : ' am'}`;
  const r = parseTime(text);
  return r.ok ? r.value : null;
}

export const clockTyped = (f: TimeFields): boolean => !!(f.h.trim() || f.m.trim());

/** The fields for a time of day on a 24-hour or a 12-hour clock. */
export function clockFields(minutes: Minutes, h24: boolean): TimeFields {
  const t = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hh = Math.floor(t / 60);
  const mm = String(t % 60).padStart(2, '0');
  if (h24) return { h: String(hh), m: mm, pm: hh >= 12 };
  return { h: String(hh % 12 === 0 ? 12 : hh % 12), m: mm, pm: hh >= 12 };
}

/** Switch a time between the 12-hour and the 24-hour clock without changing the moment it names. Unreadable text is left as typed. */
export function switchClock(f: TimeFields, from24: boolean, to24: boolean): TimeFields {
  const v = readClock(f, from24);
  return v === null ? f : clockFields(v, to24);
}

export interface Shift {
  span: TimeSpan;
  start: Minutes;
  end: Minutes;
  breakMinutes: number;
}

export function shift(start: Minutes, end: Minutes, breakMinutes: number, fullDayWhenEqual: boolean): Shift | null {
  const r = timeBetween(start, end, { breakMinutes, fullDayWhenEqual });
  return r.ok ? { span: r.value, start, end, breakMinutes } : null;
}

export const clock24 = formatTime;
