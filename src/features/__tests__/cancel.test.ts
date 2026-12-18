import { fractionSteps, type FracStep } from '../../engine/school';
import {
  MAX_TILES, PANEL_COUNT, beatView, cancelLayout, cancelPlan, clampBeat, factorize, joinList, lastBeat, panelView,
  penStroke, presentation, rowX, spokenParts, tileStates, wobble, type TilesPlan,
} from '../cancel';

const f = (num: number, den: number) => ({ num: BigInt(num), den: BigInt(den) });

/** The plan for a ÷ b exactly as the engine would hand it to the screen. */
function planFor(a: [number, number], op: '+' | '-' | '×' | '÷', b: [number, number]) {
  const { steps } = fractionSteps(f(...a), op, f(...b));
  const s = steps.find((x): x is Extract<FracStep, { kind: 'simplify' }> => x.kind === 'simplify');
  return s ? cancelPlan(s) : null;
}
const tiles = (p: ReturnType<typeof cancelPlan> | null): TilesPlan => {
  if (!p || p.kind !== 'tiles') throw new Error('expected tiles');
  return p;
};

describe('factorize', () => {
  it('lists prime factors in ascending order with repeats', () => {
    expect(factorize(1n)).toEqual([]);
    expect(factorize(2n)).toEqual([2]);
    expect(factorize(10n)).toEqual([2, 5]);
    expect(factorize(20n)).toEqual([2, 2, 5]);
    expect(factorize(36n)).toEqual([2, 2, 3, 3]);
    expect(factorize(97n)).toEqual([97]);
    expect(factorize(256n)).toEqual([2, 2, 2, 2, 2, 2, 2, 2]);
  });
  it('refuses what cannot be tiles', () => {
    expect(factorize(0n)).toBeNull();
    expect(factorize(-6n)).toBeNull();
    expect(factorize(257n * 2n)).toEqual([2, 257]);
    expect(factorize(1009n)).toBeNull(); // a prime above 999 has no tile
    expect(factorize(512n)).toBeNull(); // nine 2s is over the cap
    expect(factorize(BigInt(Number.MAX_SAFE_INTEGER) + 1n)).toBeNull();
  });
  it('multiplies back to the number', () => {
    for (const n of [12n, 18n, 100n, 360n, 729n, 1001n, 2310n]) {
      const fs = factorize(n)!;
      expect(fs.reduce((a, b) => a * BigInt(b), 1n)).toBe(n);
    }
  });
});

describe('cancelPlan', () => {
  it('10/20 factors as 2x5 over 2x2x5 and pairs 2 and 5', () => {
    const p = tiles(cancelPlan({ from: f(10, 20), gcd: 10n, to: f(1, 2) }));
    expect(p.num.map((t) => t.value)).toEqual([2, 5]);
    expect(p.den.map((t) => t.value)).toEqual([2, 2, 5]);
    expect(p.pairs.map((x) => x.value)).toEqual([2, 5]);
    expect(p.pairs).toEqual([
      { value: 2, numIndex: 0, denIndex: 0 },
      { value: 5, numIndex: 1, denIndex: 2 },
    ]);
    expect(p.from).toEqual({ num: '10', den: '20' });
    expect(p.to).toEqual({ num: '1', den: '2' });
  });

  it('paired values multiply to the engine gcd, for many fractions', () => {
    const cases: [number, number, number, number][] = [[10, 20, 10, 1], [12, 18, 6, 2], [36, 48, 12, 3], [100, 250, 50, 1], [21, 14, 7, 3], [72, 96, 24, 3], [64, 256, 64, 1]];
    for (const [n, d] of cases) {
      const g = (a: bigint, b: bigint): bigint => (b === 0n ? a : g(b, a % b));
      const gg = g(BigInt(n), BigInt(d));
      const p = tiles(cancelPlan({ from: f(n, d), gcd: gg, to: { num: BigInt(n) / gg, den: BigInt(d) / gg } }));
      expect(p.pairs.reduce((a, x) => a * BigInt(x.value), 1n)).toBe(gg);
      // every pair joins equal values, each tile used once
      expect(new Set(p.pairs.map((x) => x.numIndex)).size).toBe(p.pairs.length);
      expect(new Set(p.pairs.map((x) => x.denIndex)).size).toBe(p.pairs.length);
      for (const x of p.pairs) {
        expect(p.num[x.numIndex].value).toBe(x.value);
        expect(p.den[x.denIndex].value).toBe(x.value);
      }
    }
  });

  it('reads the simplify step the engine really emits (3/4 x 2/3 gives 6/12 then 1/2)', () => {
    const p = tiles(planFor([3, 4], '×', [2, 3]));
    expect(p.from).toEqual({ num: '6', den: '12' });
    expect(p.to).toEqual({ num: '1', den: '2' });
    expect(p.pairs.map((x) => x.value)).toEqual([2, 3]);
  });

  it('a numerator that cancels away entirely leaves an empty row (5/10)', () => {
    const p = tiles(cancelPlan({ from: f(5, 10), gcd: 5n, to: f(1, 2) }));
    expect(p.num.map((t) => t.value)).toEqual([5]);
    expect(p.pairs).toHaveLength(1);
    const v = beatView(p, lastBeat(p));
    expect(tileStates(p, v).num).toEqual(['struck']);
    expect(tileStates(p, v).den).toEqual(['live', 'struck']);
  });

  it('carries the sign apart from the digits', () => {
    const p = tiles(cancelPlan({ from: f(-10, 20), gcd: 10n, to: f(-1, 2) }));
    expect(p.negative).toBe(true);
    expect(p.from.num).toBe('10');
    expect(spokenParts(p).a).toBe('−10');
    expect(spokenParts(p).c).toBe('−1');
  });

  it('gcd 1 is already in lowest terms: nothing to animate', () => {
    expect(cancelPlan({ from: f(3, 4), gcd: 1n, to: f(3, 4) })).toEqual({ kind: 'lowest' });
    expect(cancelPlan({ from: f(3, 4), gcd: 0n, to: f(3, 4) })).toEqual({ kind: 'lowest' });
  });

  it('large numbers fall back to the gcd as text', () => {
    // 2^10 over 2^11 has more than MAX_TILES factors
    const big = cancelPlan({ from: f(1024, 2048), gcd: 1024n, to: f(1, 2) });
    expect(big).toMatchObject({ kind: 'text', gcd: 1024n });
    // a large prime has no tile
    const prime = cancelPlan({ from: f(1009 * 2, 1009 * 3), gcd: 1009n, to: f(2, 3) });
    expect(prime.kind).toBe('text');
    // beyond double precision
    const huge = cancelPlan({ from: { num: 10n ** 20n, den: 2n * 10n ** 20n }, gcd: 10n ** 20n, to: f(1, 2) });
    expect(huge.kind).toBe('text');
    // zero has no tiles either
    expect(cancelPlan({ from: f(0, 5), gcd: 5n, to: f(0, 1) }).kind).toBe('text');
  });

  it('never plans more than MAX_TILES tiles on a side', () => {
    const p = tiles(cancelPlan({ from: f(128, 256), gcd: 128n, to: f(1, 2) }));
    expect(p.num.length).toBeLessThanOrEqual(MAX_TILES);
    expect(p.den.length).toBeLessThanOrEqual(MAX_TILES);
  });

  it('falls back to text when the engine numbers disagree with the picture', () => {
    expect(cancelPlan({ from: f(10, 20), gcd: 5n, to: f(1, 2) }).kind).toBe('text'); // wrong gcd
    expect(cancelPlan({ from: f(10, 20), gcd: 10n, to: f(1, 3) }).kind).toBe('text'); // wrong result
  });

  it('equal values share shape and tone; different values differ in both', () => {
    const p = tiles(cancelPlan({ from: f(12, 18), gcd: 6n, to: f(2, 3) }));
    const all = [...p.num, ...p.den];
    for (const a of all) for (const b of all) {
      if (a.value === b.value) { expect(a.shape).toBe(b.shape); expect(a.tone).toBe(b.tone); }
      else { expect(a.shape === b.shape && a.tone === b.tone).toBe(false); }
    }
    // colour is never the only cue: the three values here have three different shapes
    expect(new Set(all.map((t) => t.shape)).size).toBe(new Set(all.map((t) => t.value)).size);
  });
});

describe('beats and panels', () => {
  const p = tiles(cancelPlan({ from: f(10, 20), gcd: 10n, to: f(1, 2) }));
  it('one beat per pair plus the factored start and the close', () => {
    expect(lastBeat(p)).toBe(3);
    expect(beatView(p, 0)).toEqual({ paired: 0, struck: 0, closed: false });
    expect(beatView(p, 1)).toEqual({ paired: 1, struck: 1, closed: false });
    expect(beatView(p, 2)).toEqual({ paired: 2, struck: 2, closed: false });
    expect(beatView(p, 3)).toEqual({ paired: 2, struck: 2, closed: true });
  });
  it('clamps beats', () => {
    expect(clampBeat(p, -4)).toBe(0);
    expect(clampBeat(p, 99)).toBe(3);
    expect(beatView(p, 99).closed).toBe(true);
  });
  it('four panels: factor, pair, cut, close', () => {
    expect(PANEL_COUNT).toBe(4);
    expect(panelView(p, 0)).toEqual({ paired: 0, struck: 0, closed: false });
    expect(panelView(p, 1)).toEqual({ paired: 2, struck: 0, closed: false });
    expect(panelView(p, 2)).toEqual({ paired: 2, struck: 2, closed: false });
    expect(panelView(p, 3)).toEqual({ paired: 2, struck: 2, closed: true });
    expect(panelView(p, 9)).toEqual(panelView(p, 3));
  });
  it('tile states follow the view', () => {
    expect(tileStates(p, beatView(p, 0))).toEqual({ num: ['live', 'live'], den: ['live', 'live', 'live'] });
    expect(tileStates(p, beatView(p, 1))).toEqual({ num: ['struck', 'live'], den: ['struck', 'live', 'live'] });
    expect(tileStates(p, panelView(p, 1))).toEqual({ num: ['paired', 'paired'], den: ['paired', 'live', 'paired'] });
    expect(tileStates(p, panelView(p, 2))).toEqual({ num: ['struck', 'struck'], den: ['struck', 'live', 'struck'] });
  });
});

describe('presentation', () => {
  it('maps the motion mode and the reading-steps setting', () => {
    expect(presentation('full', false)).toBe('auto');
    expect(presentation('full', true)).toBe('step');
    expect(presentation('reduced', false)).toBe('panels');
    expect(presentation('reduced', true)).toBe('panels');
    expect(presentation('calm', false)).toBe('panels');
    expect(presentation('shot', true)).toBe('still');
  });
});

describe('layout', () => {
  const p = tiles(cancelPlan({ from: f(10, 20), gcd: 10n, to: f(1, 2) }));
  const l = cancelLayout(p);
  it('centres rows in the figure width', () => {
    expect(l.width).toBe(3 * l.size + 2 * l.gap);
    expect(rowX(3, 0, 10, 2, 34)).toBe(0);
    expect(rowX(2, 0, 10, 2, 34)).toBe(6);
    expect(l.num.x0).toHaveLength(2);
    expect(l.den.x0).toHaveLength(3);
  });
  it('struck tiles stay put and live ones slide into a centred row', () => {
    // numerator 2,5 both struck: both stay. denominator 2,2,5: index 1 (the second 2) is live and moves to centre
    expect(l.num.x1).toEqual(l.num.x0);
    expect(l.den.x1[0]).toBe(l.den.x0[0]);
    expect(l.den.x1[2]).toBe(l.den.x0[2]);
    expect(l.den.x1[1]).toBe(rowX(1, 0, l.size, l.gap, l.width));
  });
  it('the closed bar is as wide as what remains and never narrower than a tile', () => {
    expect(l.barFrom).toBe(l.width);
    expect(l.barTo).toBe(l.size);
    expect(l.barTo).toBeLessThan(l.barFrom);
  });
  it('long rows get smaller tiles and still fit', () => {
    const big = tiles(cancelPlan({ from: f(128, 256), gcd: 128n, to: f(1, 2) }));
    const bl = cancelLayout(big);
    expect(bl.size).toBeLessThan(l.size);
    expect(bl.width).toBeLessThanOrEqual(8 * 30 + 7 * 5);
  });
});

describe('penStroke', () => {
  it('is deterministic, near the tile and has a real length', () => {
    const a = penStroke(50, 60, 34, 7);
    expect(penStroke(50, 60, 34, 7)).toEqual(a);
    expect(penStroke(50, 60, 34, 8).d).not.toBe(a.d);
    expect(a.length).toBeGreaterThan(34);
    expect(a.length).toBeLessThan(34 * 2);
    expect(a.d).toMatch(/^M-?\d+(\.\d)? -?\d+(\.\d)? L.* L/);
  });
  it('wobble stays in [-1, 1]', () => {
    for (let i = 0; i < 200; i++) { const w = wobble(i); expect(w).toBeGreaterThanOrEqual(-1); expect(w).toBeLessThanOrEqual(1); }
  });
});

describe('words', () => {
  it('joins lists with a translated "and"', () => {
    expect(joinList([2], 'and')).toBe('2');
    expect(joinList([2, 5], 'and')).toBe('2 and 5');
    expect(joinList([2, 3, 5], 'og')).toBe('2, 3 og 5');
    expect(joinList([], 'and')).toBe('');
  });
  it('gives the parts of "10 over 20 simplifies to 1 over 2 by cancelling 2 and 5"', () => {
    const p = tiles(cancelPlan({ from: f(10, 20), gcd: 10n, to: f(1, 2) }));
    expect(spokenParts(p)).toEqual({ a: '10', b: '20', c: '1', d: '2', values: [2, 5] });
  });
});
