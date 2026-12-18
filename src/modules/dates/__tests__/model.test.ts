import { addToDate, formatYmd, parseYmd } from '../../../engine/dates';
import {
  added, ageView, between, clockFields, dateInvalid, fieldsOf, readClock, readCount, readDate, shift, switchClock, todayYmd,
} from '../model';

const ymd = (s: string) => {
  const r = parseYmd(s);
  if (!r.ok) throw new Error(s);
  return r.value;
};

describe('todayYmd', () => {
  it('reads the local calendar day, not the UTC one', () => {
    // 23:30 local on 18 Dec is already 19 Dec in UTC for anyone west of UTC; the local fields must win
    expect(todayYmd(new Date(2026, 11, 18, 23, 30))).toEqual({ y: 2026, m: 12, d: 18 });
    expect(todayYmd(new Date(2027, 0, 1, 0, 5))).toEqual({ y: 2027, m: 1, d: 1 });
  });
});

describe('readDate', () => {
  it('reads three fields', () => {
    expect(readDate({ m: '3', d: '3', y: '2026' })).toEqual({ y: 2026, m: 3, d: 3 });
    expect(readDate(fieldsOf({ y: 1990, m: 5, d: 15 }))).toEqual({ y: 1990, m: 5, d: 15 });
  });
  it('rejects what is not a real date', () => {
    expect(readDate({ m: '2', d: '30', y: '2026' })).toBeNull();
    expect(readDate({ m: '13', d: '1', y: '2026' })).toBeNull();
    expect(readDate({ m: '2', d: '29', y: '2026' })).toBeNull();
    expect(readDate({ m: '2', d: '29', y: '2028' })).not.toBeNull();
    expect(readDate({ m: '', d: '1', y: '2026' })).toBeNull();
    expect(readDate({ m: '1', d: '1', y: '26' })).toBeNull(); // a two-digit year is not guessed
    expect(readDate({ m: '1', d: 'x', y: '2026' })).toBeNull();
    expect(readDate({ m: '1', d: '1', y: '0000' })).toBeNull();
  });
  it('only an unreadable typed date is invalid; an empty one is just not yet', () => {
    expect(dateInvalid({ m: '', d: '', y: '' })).toBe(false);
    expect(dateInvalid({ m: '2', d: '30', y: '2026' })).toBe(true);
    expect(dateInvalid({ m: '3', d: '3', y: '2026' })).toBe(false);
  });
});

describe('readCount', () => {
  it('blank is zero, a whole number is itself, anything else is null', () => {
    expect(readCount('')).toBe(0);
    expect(readCount(' 45 ')).toBe(45);
    expect(readCount('1.5')).toBeNull();
    expect(readCount('-3')).toBeNull();
    expect(readCount('9999999')).toBeNull();
  });
});

describe('between', () => {
  it('3 March to 31 December 2026 is 303 days, Tuesday to Thursday', () => {
    const b = between(ymd('2026-03-03'), ymd('2026-12-31'))!;
    expect(b.span.totalDays).toBe(303);
    expect([b.weekdayFrom, b.weekdayTo]).toEqual([2, 4]); // 0 = Sunday
    expect([b.span.weeks, b.span.weekDays]).toEqual([43, 2]);
    expect([b.span.years, b.span.months, b.span.days]).toEqual([0, 9, 28]);
    expect(formatYmd(b.anchor)).toBe('2026-12-03');
    expect(b.span.reversed).toBe(false);
  });
  it('typed the other way round it is the same span, marked reversed', () => {
    const b = between(ymd('2026-12-31'), ymd('2026-03-03'))!;
    expect(b.span.totalDays).toBe(303);
    expect(b.span.reversed).toBe(true);
    expect(formatYmd(b.from)).toBe('2026-03-03');
  });
  it('the same day is 0 days', () => {
    expect(between(ymd('2026-05-05'), ymd('2026-05-05'))!.span.totalDays).toBe(0);
  });
  it('crosses a leap day: 28 Feb to 1 Mar is 2 days in 2024 and 1 in 2026', () => {
    expect(between(ymd('2024-02-28'), ymd('2024-03-01'))!.span.totalDays).toBe(2);
    expect(between(ymd('2026-02-28'), ymd('2026-03-01'))!.span.totalDays).toBe(1);
  });
});

describe('added', () => {
  it('matches addToDate whatever the mix', () => {
    const start = ymd('2026-01-31');
    for (const sign of [1, -1] as const) {
      for (const off of [{ months: 1 }, { years: 1, months: 2, weeks: 3, days: 4 }, { days: 30 }, { weeks: 2 }, {}]) {
        const want = addToDate(start, off, sign);
        const got = added(start, off, sign);
        expect(got?.result).toEqual(want.ok ? want.value : undefined);
      }
    }
  });
  it('31 Jan plus 1 month is 28 Feb and is marked clamped; 31 Jan plus 2 months is 31 Mar', () => {
    const one = added(ymd('2026-01-31'), { months: 1 }, 1)!;
    expect(formatYmd(one.result)).toBe('2026-02-28');
    expect(one.clamped).toBe(true);
    const two = added(ymd('2026-01-31'), { months: 2 }, 1)!;
    expect(formatYmd(two.result)).toBe('2026-03-31');
    expect(two.clamped).toBe(false);
    expect(formatYmd(added(ymd('2024-01-31'), { months: 1 }, 1)!.result)).toBe('2024-02-29');
  });
  it('lists months then days as two steps, each from where the last ended', () => {
    const a = added(ymd('2026-12-18'), { months: 1, days: 30 }, 1)!;
    expect(a.steps.map((s) => [s.kind, s.amount, formatYmd(s.from), formatYmd(s.to)])).toEqual([
      ['months', 1, '2026-12-18', '2027-01-18'],
      ['days', 30, '2027-01-18', '2027-02-17'],
    ]);
  });
  it('taking away counts back, and 30 days before 2026-12-18 is 2026-11-18', () => {
    const a = added(ymd('2026-12-18'), { days: 30 }, -1)!;
    expect(formatYmd(a.result)).toBe('2026-11-18');
    expect(a.steps).toHaveLength(1);
    expect(a.steps[0].amount).toBe(-30);
  });
  it('adding nothing leaves the date and no steps', () => {
    const a = added(ymd('2026-12-18'), {}, 1)!;
    expect(formatYmd(a.result)).toBe('2026-12-18');
    expect(a.steps).toEqual([]);
  });
  it('weekday of the result: 18 Dec 2026 is a Friday', () => {
    expect(added(ymd('2026-12-18'), {}, 1)!.weekday).toBe(5);
  });
  it('is null past the calendar', () => {
    expect(added(ymd('9999-12-31'), { days: 1 }, 1)).toBeNull();
  });
});

describe('ageView', () => {
  it('born 15 May 1990, on 18 Dec 2026: 36 years 7 months 3 days, a Tuesday, next birthday in 148 days', () => {
    const v = ageView(ymd('1990-05-15'), ymd('2026-12-18'));
    if (v === null || v === 'order') throw new Error('expected an age');
    expect([v.age.years, v.age.months, v.age.days]).toEqual([36, 7, 3]);
    expect(v.age.bornOn).toBe(2);
    expect(v.age.daysUntilBirthday).toBe(148);
    expect(formatYmd(v.age.nextBirthday!)).toBe('2027-05-15');
    expect(v.nextWeekday).toBe(6); // 15 May 2027 is a Saturday
    expect(formatYmd(v.afterYears)).toBe('2026-05-15');
    expect(formatYmd(v.afterMonths)).toBe('2026-12-15');
    expect(v.leapBirthday).toBe(false);
  });
  it('a 29 February birthday is flagged', () => {
    const v = ageView(ymd('2000-02-29'), ymd('2001-02-28'));
    if (v === null || v === 'order') throw new Error('expected an age');
    expect(v.leapBirthday).toBe(true);
    expect(v.age.years).toBe(1);
  });
  it('a birth date after the other date is the order case, not an age', () => {
    expect(ageView(ymd('2030-01-01'), ymd('2026-12-18'))).toBe('order');
  });
});

describe('clock fields', () => {
  it('reads 12-hour and 24-hour times', () => {
    expect(readClock({ h: '10', m: '00', pm: true }, false)).toBe(22 * 60);
    expect(readClock({ h: '6', m: '00', pm: false }, false)).toBe(6 * 60);
    expect(readClock({ h: '12', m: '00', pm: false }, false)).toBe(0);
    expect(readClock({ h: '12', m: '30', pm: true }, false)).toBe(12 * 60 + 30);
    expect(readClock({ h: '22', m: '5', pm: false }, true)).toBe(22 * 60 + 5);
  });
  it('blank minutes mean :00; bad hours and minutes are null', () => {
    expect(readClock({ h: '9', m: '', pm: false }, false)).toBe(9 * 60);
    expect(readClock({ h: '13', m: '00', pm: false }, false)).toBeNull(); // no 13 on a 12-hour clock
    expect(readClock({ h: '0', m: '00', pm: false }, false)).toBeNull();
    expect(readClock({ h: '24', m: '00', pm: false }, true)).toBeNull();
    expect(readClock({ h: '9', m: '75', pm: false }, false)).toBeNull();
    expect(readClock({ h: '', m: '30', pm: false }, false)).toBeNull();
  });
  it('switching clocks keeps the moment', () => {
    expect(switchClock({ h: '10', m: '00', pm: true }, false, true)).toEqual({ h: '22', m: '00', pm: true });
    expect(switchClock({ h: '22', m: '00', pm: true }, true, false)).toEqual({ h: '10', m: '00', pm: true });
    expect(switchClock({ h: '12', m: '15', pm: false }, false, true)).toEqual({ h: '0', m: '15', pm: false });
    expect(clockFields(0, false)).toEqual({ h: '12', m: '00', pm: false });
    const junk = { h: 'x', m: '', pm: false };
    expect(switchClock(junk, false, true)).toBe(junk);
  });
});

describe('shift', () => {
  it('10 pm to 6 am is 8 hours and crosses midnight', () => {
    const s = shift(22 * 60, 6 * 60, 0, false)!;
    expect([s.span.hours, s.span.minutes, s.span.crossedMidnight]).toEqual([8, 0, true]);
  });
  it('a 30 minute break comes off the worked time', () => {
    const s = shift(9 * 60, 17 * 60 + 30, 30, false)!;
    expect(s.span.totalMinutes).toBe(510);
    expect(s.span.workedMinutes).toBe(480);
  });
  it('equal times are 0, or a full day when asked', () => {
    expect(shift(600, 600, 0, false)!.span.totalMinutes).toBe(0);
    expect(shift(600, 600, 0, true)!.span.totalMinutes).toBe(1440);
  });
  it('a break longer than the shift is null', () => {
    expect(shift(600, 660, 90, false)).toBeNull();
  });
});
