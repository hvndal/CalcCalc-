import { Rat } from '../../engine/rat';
import { formatFeetInches, parseLength } from '../../engine/length';
import { PRECISIONS, combineLengths, type Precision } from '../build';
import {
  MAX_TICK_DEN, TICK_BUDGET, betweenTicks, gridUnits, inchesToRat, insertAt, labelStep, lengthText, pickWindowStart,
  readSegments, readoutText, retarget, rulerPlan, snapInches, snapped, stepBuzz, tickHeight, tickDen, tickLabel, tickLevel,
  unitsOf, visibleTicks, windowSteps,
} from '../ruler';

const L = (s: string) => parseLength(s)!;

describe('snapped uses the engine rounding', () => {
  test('matches formatFeetInches for every precision over a sweep, both signs, including exact halves', () => {
    for (const den of PRECISIONS) {
      for (let k = -300; k <= 300; k++) {
        const v = Rat.of(k, 128); // lands on and between ticks of every precision, and on every tie
        const fi = formatFeetInches(v, den);
        const total = Rat.of(fi.feet * 12n + fi.inches, 1n).add(Rat.of(fi.num, fi.den));
        expect(snapped(v, den).eq(fi.negative ? total.neg() : total)).toBe(true);
      }
    }
  });
  test('ties go away from zero: 1/32 at 1/16 is 1/16, and -1/32 is -1/16', () => {
    expect(snapped(Rat.of(1, 32), 16).eq(Rat.of(1, 16))).toBe(true);
    expect(snapped(Rat.of(-1, 32), 16).eq(Rat.of(-1, 16))).toBe(true);
    expect(snapped(Rat.of(3, 32), 16).eq(Rat.of(1, 8))).toBe(true);
    expect(snapped(Rat.of(-3, 32), 16).eq(Rat.of(-1, 8))).toBe(true);
  });
  test('a value already on a tick does not move', () => {
    expect(snapped(L('5\' 3 3/8"'), 8).eq(L('5\' 3 3/8"'))).toBe(true);
  });
  test('betweenTicks is the opposite of the engine exact flag', () => {
    for (const den of PRECISIONS) {
      for (let k = -40; k <= 40; k++) {
        const v = Rat.of(k, 96);
        expect(betweenTicks(v, den)).toBe(!formatFeetInches(v, den).exact);
      }
    }
    expect(betweenTicks(Rat.of(1, 3), 16)).toBe(true);
    expect(betweenTicks(Rat.of(3, 8), 16)).toBe(false);
  });
});

describe('a finger position snaps like the engine', () => {
  test('inchesToRat is exact for dyadic positions and safe for bad input', () => {
    expect(inchesToRat(0.5).eq(Rat.of(1, 2))).toBe(true);
    expect(inchesToRat(-2.25).eq(Rat.of(-9, 4))).toBe(true);
    expect(inchesToRat(Number.NaN).eq(Rat.ZERO)).toBe(true);
    expect(inchesToRat(Infinity).eq(Rat.ZERO)).toBe(true);
  });
  test('snapInches matches snapped of the same exact value, ties away from zero for negatives', () => {
    for (const den of PRECISIONS) {
      for (let k = -200; k <= 200; k++) {
        const x = k / 128;
        expect(snapInches(x, den).eq(snapped(Rat.of(k, 128), den))).toBe(true);
      }
    }
    // a naive Math.round would send -2.5 to -2; the engine sends it to -3
    expect(snapInches(-2.5, 2 as Precision).eq(Rat.of(-5, 2))).toBe(true);
    expect(snapInches(-0.75, 2 as Precision).eq(Rat.of(-1, 1))).toBe(true);
    expect(snapInches(0.75, 2 as Precision).eq(Rat.of(1, 1))).toBe(true);
  });
  test('gridUnits reads back the step count of a snapped value', () => {
    expect(gridUnits(L('3/8"'), 16)).toBe(6);
    expect(gridUnits(L('-3/8"'), 16)).toBe(-6);
    expect(unitsOf(L('3/8"'), 16)).toBe(6);
  });
});

describe('ticks', () => {
  test('whole inches are level 0, halves 1, quarters 2, sixteenths 4, thirty-seconds 5', () => {
    expect(tickLevel(0, 16)).toBe(0);
    expect(tickLevel(16, 16)).toBe(0);
    expect(tickLevel(8, 16)).toBe(1);
    expect(tickLevel(4, 16)).toBe(2);
    expect(tickLevel(12, 16)).toBe(2);
    expect(tickLevel(2, 16)).toBe(3);
    expect(tickLevel(1, 16)).toBe(4);
    expect(tickLevel(-1, 32)).toBe(5);
    expect(tickLevel(-32, 32)).toBe(0);
  });
  test('larger fractions are taller', () => {
    for (let l = 1; l <= 5; l++) expect(tickHeight(l)).toBeLessThan(tickHeight(l - 1));
    expect(tickHeight(9)).toBe(tickHeight(5));
  });
  test('the window holds about 40 ticks at every precision, and 1/64 draws ticks to 1/32 only', () => {
    for (const den of PRECISIONS) {
      const steps = windowSteps(den);
      expect(steps).toBeLessThanOrEqual(TICK_BUDGET);
      expect(tickDen(den)).toBeLessThanOrEqual(MAX_TICK_DEN);
      const ticks = visibleTicks(0, steps, tickDen(den));
      expect(ticks.length).toBe(steps + 1);
      expect(ticks.length).toBeLessThanOrEqual(TICK_BUDGET + 1);
    }
    expect(windowSteps(2)).toBe(24); // a foot is the widest window
    expect(tickDen(64)).toBe(32);
  });
  test('the window starts where asked: at 63 inches, at a mile, and below zero', () => {
    const at63 = visibleTicks(63 * 16, windowSteps(16), 16);
    expect(at63[0]).toEqual({ units: 1008, level: 0 });
    expect(at63.length).toBeLessThanOrEqual(TICK_BUDGET + 1);
    const mile = visibleTicks(63360 * 16, windowSteps(16), 16);
    expect(mile[0].units).toBe(1013760);
    expect(mile[0].level).toBe(0);
    expect(mile.length).toBeLessThanOrEqual(TICK_BUDGET + 1);
    const neg = visibleTicks(-20, 40, 16);
    expect(neg[0].units).toBe(-20);
    expect(neg.find((t) => t.units === 0)?.level).toBe(0);
    expect(neg.find((t) => t.units === -8)?.level).toBe(1);
  });
});

describe('the window follows the bracket', () => {
  const steps = 40;
  test('with nothing before it, small values show from zero with a margin', () => {
    const s = pickWindowStart(null, [10], steps);
    expect(s).toBeLessThanOrEqual(0);
    expect(10).toBeLessThanOrEqual(s + steps);
    expect(0).toBeGreaterThanOrEqual(s);
  });
  test('a value deep along the ruler keeps its end on screen and zero off to the left', () => {
    const s = pickWindowStart(null, [1008 + 6], steps); // 63 3/8 at 1/16
    expect(s).toBeGreaterThan(0);
    expect(1008 + 6).toBeGreaterThanOrEqual(s);
    expect(1008 + 6).toBeLessThanOrEqual(s + steps);
  });
  test('typing inside the window does not move it', () => {
    const first = pickWindowStart(null, [1014], steps);
    expect(pickWindowStart(first, [1014 + 3], steps)).toBe(first);
    expect(pickWindowStart(first, [1014 - 2], steps)).toBe(first);
  });
  test('leaving the window moves it so the end is back on screen', () => {
    const first = pickWindowStart(null, [1014], steps);
    const next = pickWindowStart(first, [first + steps + 20], steps);
    expect(next).not.toBe(first);
    expect(first + steps + 20).toBeLessThanOrEqual(next + steps);
    expect(first + steps + 20).toBeGreaterThanOrEqual(next);
  });
  test('both ends of a pair of lengths stay in when they fit together', () => {
    const s = pickWindowStart(null, [30, 18], steps);
    for (const p of [30, 18]) { expect(p).toBeGreaterThanOrEqual(s); expect(p).toBeLessThanOrEqual(s + steps); }
  });
  test('a negative result is shown too', () => {
    const s = pickWindowStart(null, [-12, 20], steps);
    for (const p of [-12, 20]) { expect(p).toBeGreaterThanOrEqual(s); expect(p).toBeLessThanOrEqual(s + steps); }
  });
});

describe('labels', () => {
  test('the step grows as the ticks get closer', () => {
    expect(labelStep(16, 100)).toBe(1); // very wide: every tick may carry a number
    expect(labelStep(16, 20)).toBe(4);
    expect(labelStep(4, 7.5)).toBe(8); // 2 inches at 4 ticks an inch
    expect(labelStep(4, 0.1)).toBeGreaterThan(4);
  });
  test('labels read as whole inches and fractions', () => {
    expect(tickLabel(0, 16)).toBe('0');
    expect(tickLabel(16, 16)).toBe('1');
    expect(tickLabel(1014, 16)).toBe('63 3/8');
    expect(tickLabel(6, 16)).toBe('3/8');
    expect(tickLabel(-8, 16)).toBe('-1/2');
  });
});

describe('text in, text out', () => {
  test('lengthText parses back to the snapped value, both signs, whole feet, tiny and big', () => {
    const samples = ['0', '3/8', '1/16', '7', '12', '5\' 3 3/8"', '5\'', '6\' 1/2"', '100\' 11 15/16"', '-3/8', '-5\' 3 3/8"', '-12'];
    for (const s of samples) {
      for (const den of [16, 32, 64] as Precision[]) {
        const v = s.includes("'") || s.includes('"') ? L(s) : L(s + '"');
        const sn = snapped(v, den);
        const back = parseLength(lengthText(v, den));
        expect(back).not.toBeNull();
        expect(back!.eq(sn)).toBe(true);
      }
    }
  });
  test('lengthText is the form people type', () => {
    expect(lengthText(L('5\' 3 3/8"'), 16)).toBe('5\' 3 3/8"');
    expect(lengthText(Rat.ZERO, 16)).toBe('0"');
    expect(lengthText(L('3/8"'), 16)).toBe('3/8"');
    expect(lengthText(L('5\''), 16)).toBe('5\'');
    expect(lengthText(L('6\' 1/2"'), 16)).toBe('6\' 1/2"');
    expect(lengthText(L('-1/2"'), 16)).toBe('-1/2"');
  });
  test('readoutText names the units and matches the engine split', () => {
    const u = { ft: 'ft', in: 'in' };
    expect(readoutText(formatFeetInches(L('5\' 3 3/8"'), 16), u)).toBe('5 ft 3 3/8 in');
    expect(readoutText(formatFeetInches(L('3/8"'), 16), u)).toBe('3/8 in');
    expect(readoutText(formatFeetInches(L('5\''), 16), u)).toBe('5 ft');
    expect(readoutText(formatFeetInches(Rat.ZERO, 16), u)).toBe('0 in');
    expect(readoutText(formatFeetInches(L('-1/2"'), 16), u)).toBe('-1/2 in');
  });
  test('insertAt puts the mark at the caret or over a selection', () => {
    expect(insertAt('5 3', { start: 1, end: 1 }, "'")).toEqual({ text: "5' 3", cursor: 2 });
    expect(insertAt('53', { start: 2, end: 2 }, '"')).toEqual({ text: '53"', cursor: 3 });
    expect(insertAt('abc', { start: 1, end: 3 }, "'")).toEqual({ text: "a'", cursor: 2 });
    expect(insertAt('ab', { start: 9, end: 9 }, "'")).toEqual({ text: "ab'", cursor: 3 });
    expect(insertAt('ab', { start: 2, end: 0 }, "'")).toEqual({ text: "ab'", cursor: 3 });
  });
});

describe('segments and retargeting agree with the engine total', () => {
  test('readSegments totals what combineLengths totals', () => {
    for (const op of ['+', '-'] as const) {
      const seg = readSegments('5\' 3 3/8"', '2\' 4 1/2"', op)!;
      const res = combineLengths('5\' 3 3/8"', '2\' 4 1/2"', op, 16);
      expect(res.status).toBe('ok');
      if (res.status === 'ok') expect(seg.total.eq(res.total)).toBe(true);
    }
  });
  test('a blank second field gives one segment; unreadable text gives null', () => {
    const one = readSegments('7', '  ', '+')!;
    expect(one.b).toBeNull();
    expect(one.total.eq(Rat.of(7))).toBe(true);
    expect(readSegments('banana', '1', '+')).toBeNull();
    expect(readSegments('1', 'banana', '-')).toBeNull();
  });
  test('with one length, the cursor rewrites it', () => {
    const r = retarget({ aText: '5', bText: '', op: '+', target: L('9 3/16"'), den: 16 })!;
    expect(r.field).toBe('a');
    expect(parseLength(r.text)!.eq(L('9 3/16"'))).toBe(true);
  });
  test('with two lengths the cursor rewrites the second so a + b or a - b lands on the cursor', () => {
    const target = L('10 1/2"');
    const add = retarget({ aText: '6', bText: '1', op: '+', target, den: 16 })!;
    expect(add.field).toBe('b');
    const resAdd = combineLengths('6', add.text, '+', 16);
    expect(resAdd.status === 'ok' && resAdd.total.eq(target)).toBe(true);
    const sub = retarget({ aText: '20', bText: '1', op: '-', target, den: 16 })!;
    const resSub = combineLengths('20', sub.text, '-', 16);
    expect(resSub.status === 'ok' && resSub.total.eq(target)).toBe(true);
  });
  test('a cursor left of a gives a negative second length that still round-trips', () => {
    const r = retarget({ aText: '6', bText: '1', op: '+', target: L('2"'), den: 16 })!;
    const res = combineLengths('6', r.text, '+', 16);
    expect(res.status === 'ok' && res.total.eq(L('2"'))).toBe(true);
  });
  test('a target between ticks snaps first, by the engine', () => {
    const r = retarget({ aText: '5', bText: '', op: '+', target: Rat.of(1, 32), den: 16 })!;
    expect(parseLength(r.text)!.eq(Rat.of(1, 16))).toBe(true);
  });
  test('an unreadable first field gives null', () => {
    expect(retarget({ aText: 'x', bText: '1', op: '+', target: Rat.ONE, den: 16 })).toBeNull();
  });
});

describe('haptics while dragging', () => {
  test('no change in tick, no buzz', () => {
    const r = stepBuzz({ units: 5, lastMs: 0 }, 5, 1000);
    expect(r.buzz).toBe(false);
    expect(r.state).toEqual({ units: 5, lastMs: 0 });
  });
  test('one buzz per tick when ticks are slow', () => {
    let s = { units: 0, lastMs: -1000 };
    let buzzes = 0;
    for (let i = 1; i <= 10; i++) {
      const r = stepBuzz(s, i, i * 100);
      if (r.buzz) buzzes++;
      s = r.state;
    }
    expect(buzzes).toBe(10);
  });
  test('a fast burst is capped at about 20 a second', () => {
    let s = { units: 0, lastMs: -1000 };
    let buzzes = 0;
    for (let i = 1; i <= 200; i++) { // a tick every 5 ms for one second
      const r = stepBuzz(s, i, i * 5);
      if (r.buzz) buzzes++;
      s = r.state;
    }
    expect(buzzes).toBeLessThanOrEqual(21);
    expect(buzzes).toBeGreaterThanOrEqual(19);
    expect(s.units).toBe(200); // the cursor position is always tracked
  });
  test('crossing several ticks inside the gap buzzes once and the next buzz measures from the new place', () => {
    const a = stepBuzz({ units: 0, lastMs: -1000 }, 4, 0);
    expect(a.buzz).toBe(true);
    const b = stepBuzz(a.state, 9, 10);
    expect(b.buzz).toBe(false);
    expect(b.state.units).toBe(9);
    const c = stepBuzz(b.state, 10, 60);
    expect(c.buzz).toBe(true);
  });
});

describe('motion plan', () => {
  test('full draws and slides; reduced fades with no travel; calm and screenshots show the end state', () => {
    expect(rulerPlan('full')).toEqual({ appear: 'draw', slide: true, follow: 'spring' });
    expect(rulerPlan('reduced')).toEqual({ appear: 'fade', slide: false, follow: 'jump' });
    expect(rulerPlan('calm')).toEqual({ appear: 'none', slide: false, follow: 'jump' });
    expect(rulerPlan('shot')).toEqual({ appear: 'none', slide: false, follow: 'jump' });
  });
});
