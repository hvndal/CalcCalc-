import {
  addDays, addMonths, addToDate, addWeeks, addYears, ageOn, calendarSpan, dayNumber, daysBetween, daysInMonth, formatTime,
  formatYmd, fromDayNumber, isLeapYear, isValidYmd, minutesBetweenDateTimes, parseTime, parseYmd, timeBetween, weekday, type Ymd,
} from '../dates';

const D = (y: number, m: number, d: number): Ymd => ({ y, m, d });
const val = <T,>(r: { ok: boolean; value?: T; code?: string }): T => {
  if (!r.ok) throw new Error(`expected ok, got ${r.code}`);
  return r.value as T;
};
const code = (r: { ok: boolean; code?: string }) => (r.ok ? 'ok' : r.code);

describe('calendar basics', () => {
  it('knows leap years (century rule)', () => {
    expect([1900, 2000, 2023, 2024, 2100, 2400].map(isLeapYear)).toEqual([false, true, false, true, false, true]);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });
  it('validates real dates', () => {
    expect(isValidYmd(D(2024, 2, 29))).toBe(true);
    expect(isValidYmd(D(2023, 2, 29))).toBe(false);
    expect(isValidYmd(D(2026, 13, 1))).toBe(false);
    expect(isValidYmd(D(2026, 4, 31))).toBe(false);
    expect(isValidYmd(D(0, 1, 1))).toBe(false);
    expect(isValidYmd(D(10000, 1, 1))).toBe(false);
    expect(isValidYmd(D(2026.5, 1, 1))).toBe(false);
    expect(isValidYmd(D(NaN, 1, 1))).toBe(false);
  });
  it('day numbers match known days (checked against Python datetime)', () => {
    expect(dayNumber(D(1970, 1, 1))).toBe(0);
    expect(dayNumber(D(2026, 12, 18))).toBe(20805);
    expect(fromDayNumber(20805)).toEqual(D(2026, 12, 18));
    expect(dayNumber(D(1969, 12, 31))).toBe(-1);
  });
  it('round-trips every day 1900..2100 and a sample of all years, and weekdays advance by one', () => {
    let prev = dayNumber(D(1900, 1, 1)) - 1;
    let wd = (weekday(D(1900, 1, 1)) + 6) % 7;
    for (let y = 1900; y <= 2100; y++) {
      for (let m = 1; m <= 12; m++) {
        for (let d = 1; d <= daysInMonth(y, m); d++) {
          const n = dayNumber(D(y, m, d));
          expect(n).toBe(prev + 1);
          expect(fromDayNumber(n)).toEqual(D(y, m, d));
          wd = (wd + 1) % 7;
          expect(weekday(D(y, m, d))).toBe(wd);
          prev = n;
        }
      }
    }
    for (let n = dayNumber(D(1, 1, 1)); n <= dayNumber(D(9999, 12, 31)); n += 997) expect(dayNumber(fromDayNumber(n))).toBe(n);
  });
  it('weekdays (0 = Sunday)', () => {
    expect(weekday(D(1970, 1, 1))).toBe(4); // Thursday
    expect(weekday(D(2000, 2, 29))).toBe(2); // Tuesday
    expect(weekday(D(2026, 12, 18))).toBe(5); // Friday
    expect(weekday(D(1, 1, 1))).toBe(1); // Monday
    expect(weekday(D(9999, 12, 31))).toBe(5); // Friday
  });
});

describe('parseYmd', () => {
  it('reads ISO dates', () => {
    expect(val(parseYmd('2026-12-18'))).toEqual(D(2026, 12, 18));
    expect(val(parseYmd(' 2024-2-29 '))).toEqual(D(2024, 2, 29));
    expect(formatYmd(D(7, 3, 4))).toBe('0007-03-04');
  });
  it('returns typed errors, never throws or NaN', () => {
    expect(code(parseYmd('2026-02-30'))).toBe('invalid-date');
    expect(code(parseYmd('2023-02-29'))).toBe('invalid-date');
    expect(code(parseYmd('2026-13-01'))).toBe('invalid-date');
    expect(code(parseYmd('18/12/2026'))).toBe('invalid-date');
    expect(code(parseYmd(''))).toBe('invalid-date');
    expect(code(parseYmd('0000-01-01'))).toBe('out-of-range');
    expect(code(parseYmd('12345-01-01'))).toBe('invalid-date');
  });
});

describe('days between and adding days', () => {
  it('counts days across years and leap days', () => {
    expect(daysBetween(D(2026, 1, 1), D(2027, 1, 1))).toBe(365);
    expect(daysBetween(D(2024, 1, 1), D(2025, 1, 1))).toBe(366);
    expect(daysBetween(D(2026, 3, 3), D(2026, 12, 31))).toBe(303);
    expect(daysBetween(D(2026, 3, 3), D(2026, 8, 19))).toBe(169);
    expect(daysBetween(D(2026, 8, 19), D(2026, 3, 3))).toBe(-169);
    expect(daysBetween(D(2026, 5, 5), D(2026, 5, 5))).toBe(0);
    expect(daysBetween(D(1900, 2, 28), D(1900, 3, 1))).toBe(1); // 1900 is not a leap year
    expect(daysBetween(D(2000, 2, 28), D(2000, 3, 1))).toBe(2);
  });
  it('adds and subtracts days and weeks', () => {
    expect(val(addDays(D(2026, 12, 18), 90))).toEqual(D(2027, 3, 18));
    expect(val(addDays(D(2026, 3, 1), -1))).toEqual(D(2026, 2, 28));
    expect(val(addDays(D(2024, 3, 1), -1))).toEqual(D(2024, 2, 29));
    expect(val(addDays(D(2026, 12, 31), 1))).toEqual(D(2027, 1, 1));
    expect(val(addWeeks(D(2026, 12, 18), 2))).toEqual(D(2027, 1, 1));
    expect(val(addDays(D(2026, 12, 18), 0))).toEqual(D(2026, 12, 18));
  });
  it('rejects fractions, huge counts, bad dates and results outside years 1..9999', () => {
    expect(code(addDays(D(2026, 1, 1), 1.5))).toBe('invalid-amount');
    expect(code(addDays(D(2026, 1, 1), NaN))).toBe('invalid-amount');
    expect(code(addDays(D(2026, 1, 1), 1e15))).toBe('invalid-amount');
    expect(code(addDays(D(2026, 2, 30), 1))).toBe('invalid-date');
    expect(code(addDays(D(9999, 12, 31), 1))).toBe('out-of-range');
    expect(code(addDays(D(1, 1, 1), -1))).toBe('out-of-range');
    expect(val(addDays(D(9999, 12, 30), 1))).toEqual(D(9999, 12, 31));
    expect(code(addWeeks(D(2026, 1, 1), 0.5))).toBe('invalid-amount');
  });
});

describe('months and years clamp at the end of the month', () => {
  it('31 Jan + 1 month is the last day of February', () => {
    expect(val(addMonths(D(2026, 1, 31), 1))).toEqual(D(2026, 2, 28));
    expect(val(addMonths(D(2024, 1, 31), 1))).toEqual(D(2024, 2, 29));
  });
  it('does not drift: months are always added from the original date', () => {
    expect(val(addMonths(D(2026, 1, 31), 2))).toEqual(D(2026, 3, 31));
    expect(val(addMonths(D(2026, 1, 31), 3))).toEqual(D(2026, 4, 30));
    expect(val(addMonths(D(2026, 1, 31), 13))).toEqual(D(2027, 2, 28));
  });
  it('subtracts months and years, across a year boundary', () => {
    expect(val(addMonths(D(2026, 3, 31), -1))).toEqual(D(2026, 2, 28));
    expect(val(addMonths(D(2026, 1, 15), -1))).toEqual(D(2025, 12, 15));
    expect(val(addMonths(D(2026, 1, 15), -13))).toEqual(D(2024, 12, 15));
    expect(val(addMonths(D(2026, 12, 15), 1))).toEqual(D(2027, 1, 15));
  });
  it('29 Feb + n years', () => {
    expect(val(addYears(D(2024, 2, 29), 1))).toEqual(D(2025, 2, 28));
    expect(val(addYears(D(2024, 2, 29), 4))).toEqual(D(2028, 2, 29));
    expect(val(addYears(D(2024, 2, 29), -1))).toEqual(D(2023, 2, 28));
    expect(val(addYears(D(2000, 2, 29), 100))).toEqual(D(2100, 2, 28)); // 2100 is not a leap year
  });
  it('rejects results outside the supported years', () => {
    expect(code(addYears(D(9999, 6, 1), 1))).toBe('out-of-range');
    expect(code(addYears(D(1, 6, 1), -1))).toBe('out-of-range');
    expect(code(addMonths(D(2026, 6, 1), 1e9))).toBe('invalid-amount');
    expect(code(addYears(D(2026, 6, 1), 0.5))).toBe('invalid-amount');
  });
  it('adds a mixed offset: years and months first, then weeks and days; sign -1 subtracts all', () => {
    expect(val(addToDate(D(2026, 1, 31), { months: 1, days: 1 }))).toEqual(D(2026, 3, 1));
    expect(val(addToDate(D(2026, 12, 18), { years: 1, months: 2, weeks: 1, days: 3 }))).toEqual(D(2028, 2, 28));
    expect(val(addToDate(D(2026, 3, 31), { months: 1 }, -1))).toEqual(D(2026, 2, 28));
    expect(val(addToDate(D(2026, 12, 18), { days: 90 }, -1))).toEqual(D(2026, 9, 19));
    expect(val(addToDate(D(2026, 12, 18), {}))).toEqual(D(2026, 12, 18));
    expect(code(addToDate(D(2026, 12, 18), { days: 0.5 }))).toBe('invalid-amount');
    expect(code(addToDate(D(2026, 12, 18), { years: 1e9 }))).toBe('invalid-amount');
  });
});

describe('years, months and days between', () => {
  it('whole months from the earlier date, days left over', () => {
    expect(val(calendarSpan(D(2026, 1, 31), D(2026, 3, 1)))).toMatchObject({ years: 0, months: 1, days: 1, totalDays: 29 });
    expect(val(calendarSpan(D(2024, 1, 31), D(2024, 3, 1)))).toMatchObject({ years: 0, months: 1, days: 1, totalDays: 30 });
    expect(val(calendarSpan(D(2026, 1, 15), D(2026, 12, 18)))).toMatchObject({ years: 0, months: 11, days: 3 });
    expect(val(calendarSpan(D(2020, 6, 30), D(2026, 12, 18)))).toMatchObject({ years: 6, months: 5, days: 18, totalMonths: 77 });
  });
  it('is the same in either order, with `reversed` saying which came first', () => {
    const fwd = val(calendarSpan(D(2026, 3, 3), D(2026, 8, 19)));
    const back = val(calendarSpan(D(2026, 8, 19), D(2026, 3, 3)));
    expect({ ...back, reversed: false }).toEqual(fwd);
    expect(fwd).toMatchObject({ reversed: false, years: 0, months: 5, days: 16, totalDays: 169, weeks: 24, weekDays: 1 });
    expect(back.reversed).toBe(true);
  });
  it('same day is zero everything', () => {
    expect(val(calendarSpan(D(2026, 5, 5), D(2026, 5, 5)))).toMatchObject({ years: 0, months: 0, days: 0, totalDays: 0 });
  });
  it('rejects a date that does not exist', () => {
    expect(code(calendarSpan(D(2026, 2, 30), D(2026, 5, 5)))).toBe('invalid-date');
  });
});

describe('age', () => {
  it('the usual case (verified against Python day counts)', () => {
    const a = val(ageOn(D(1990, 5, 15), D(2026, 12, 18)));
    expect(a).toMatchObject({ years: 36, months: 7, days: 3, totalDays: 13366, totalWeeks: 1909, isBirthday: false, bornOn: 2 });
    expect(a.nextBirthday).toEqual(D(2027, 5, 15));
    expect(a.daysUntilBirthday).toBe(148);
  });
  it('on the birthday itself it is today, and the age ticks over', () => {
    const a = val(ageOn(D(1990, 5, 15), D(2026, 5, 15)));
    expect(a).toMatchObject({ years: 36, months: 0, days: 0, isBirthday: true, daysUntilBirthday: 0 });
    expect(a.nextBirthday).toEqual(D(2026, 5, 15));
    expect(val(ageOn(D(1990, 5, 15), D(2026, 5, 14)))).toMatchObject({ years: 35, months: 11, days: 29 });
  });
  it('a 29 February birthday is kept on 28 February in common years', () => {
    expect(val(ageOn(D(2000, 2, 29), D(2001, 2, 28)))).toMatchObject({ years: 1, months: 0, days: 0, isBirthday: true });
    expect(val(ageOn(D(2000, 2, 29), D(2001, 2, 27)))).toMatchObject({ years: 0, months: 11, days: 29, isBirthday: false });
    expect(val(ageOn(D(2000, 2, 29), D(2004, 2, 29)))).toMatchObject({ years: 4, isBirthday: true });
    expect(val(ageOn(D(2000, 2, 29), D(2026, 3, 1))).nextBirthday).toEqual(D(2027, 2, 28));
    expect(val(ageOn(D(2000, 2, 29), D(2027, 3, 1))).nextBirthday).toEqual(D(2028, 2, 29));
  });
  it('day of birth is age zero and not a birthday', () => {
    expect(val(ageOn(D(2026, 12, 18), D(2026, 12, 18)))).toMatchObject({ years: 0, months: 0, days: 0, totalDays: 0, isBirthday: false });
  });
  it('born after the day asked is an order error; bad dates are typed errors', () => {
    expect(code(ageOn(D(2030, 1, 1), D(2026, 12, 18)))).toBe('order');
    expect(code(ageOn(D(2026, 2, 30), D(2026, 12, 18)))).toBe('invalid-date');
  });
  it('a very old age (year 1 to year 9999) still works', () => {
    expect(val(ageOn(D(1, 1, 1), D(9999, 12, 31)))).toMatchObject({ years: 9998, months: 11, days: 30, nextBirthday: null, daysUntilBirthday: null });
  });
});

describe('clock times', () => {
  it('parses 24 h and 12 h text', () => {
    expect(val(parseTime('9:30'))).toBe(570);
    expect(val(parseTime('09:30'))).toBe(570);
    expect(val(parseTime('21:05'))).toBe(1265);
    expect(val(parseTime('9:30 pm'))).toBe(1290);
    expect(val(parseTime('9:30pm'))).toBe(1290);
    expect(val(parseTime('12:00 am'))).toBe(0);
    expect(val(parseTime('12:30 PM'))).toBe(750);
    expect(val(parseTime('0:00'))).toBe(0);
    expect(val(parseTime('23:59'))).toBe(1439);
    expect(formatTime(1290)).toBe('21:30');
    expect(formatTime(1500)).toBe('01:00');
    expect(formatTime(-60)).toBe('23:00');
  });
  it('rejects what is not a time', () => {
    for (const bad of ['24:00', '9:60', '13:00 pm', '0:30 am', '9', 'abc', '', '9:5', '99:00']) expect([bad, code(parseTime(bad))]).toEqual([bad, 'invalid-time']);
  });
  it('time between, same day', () => {
    expect(val(timeBetween(570, 1065))).toMatchObject({ totalMinutes: 495, hours: 8, minutes: 15, crossedMidnight: false });
  });
  it('across midnight: an earlier end means the next day', () => {
    expect(val(timeBetween(1320, 360))).toMatchObject({ totalMinutes: 480, hours: 8, minutes: 0, crossedMidnight: true });
    expect(val(timeBetween(1439, 0))).toMatchObject({ totalMinutes: 1, crossedMidnight: true });
  });
  it('equal times are 0, or a full day when asked', () => {
    expect(val(timeBetween(600, 600))).toMatchObject({ totalMinutes: 0, crossedMidnight: false });
    expect(val(timeBetween(600, 600, { fullDayWhenEqual: true }))).toMatchObject({ totalMinutes: 1440, hours: 24, crossedMidnight: true });
  });
  it('takes a break off', () => {
    expect(val(timeBetween(570, 1065, { breakMinutes: 30 }))).toMatchObject({ totalMinutes: 495, workedMinutes: 465, workedHours: 7, workedRemainder: 45 });
    expect(code(timeBetween(570, 600, { breakMinutes: 31 }))).toBe('invalid-amount');
    expect(code(timeBetween(570, 600, { breakMinutes: -1 }))).toBe('invalid-amount');
  });
  it('rejects minutes outside a day', () => {
    expect(code(timeBetween(-1, 5))).toBe('invalid-time');
    expect(code(timeBetween(0, 1440))).toBe('invalid-time');
    expect(code(timeBetween(0.5, 5))).toBe('invalid-time');
  });
  it('time between two date-times, days apart', () => {
    expect(val(minutesBetweenDateTimes({ date: D(2026, 12, 31), minutes: 1410 }, { date: D(2027, 1, 1), minutes: 15 }))).toMatchObject({ totalMinutes: 45, days: 0, hours: 0, minutes: 45 });
    expect(val(minutesBetweenDateTimes({ date: D(2026, 12, 18), minutes: 540 }, { date: D(2026, 12, 20), minutes: 600 }))).toMatchObject({ totalMinutes: 2 * 1440 + 60, days: 2, hours: 1, minutes: 0 });
    expect(code(minutesBetweenDateTimes({ date: D(2026, 12, 20), minutes: 0 }, { date: D(2026, 12, 19), minutes: 0 }))).toBe('order');
    expect(code(minutesBetweenDateTimes({ date: D(2026, 2, 30), minutes: 0 }, { date: D(2026, 12, 19), minutes: 0 }))).toBe('invalid-date');
  });
});
