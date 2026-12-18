import { coverSide, printRunPlan, PRINT_SPREAD_MS } from '../printRun';

describe('printRunPlan', () => {
  it('runs only with full motion, in 350 ms', () => {
    expect(printRunPlan('full')).toEqual({ run: true, spreadMs: PRINT_SPREAD_MS, liftMs: 150 });
    expect(PRINT_SPREAD_MS).toBe(350);
  });
  it('changes the colourway at once in every other mode', () => {
    for (const m of ['calm', 'reduced', 'shot'] as const) expect(printRunPlan(m)).toEqual({ run: false, spreadMs: 0, liftMs: 0 });
  });
});

describe('coverSide', () => {
  it('covers the farthest corner along the longer axis', () => {
    // from the top-left corner of a 300 x 600 area the farthest reach is 600
    expect(coverSide(0, 0, 300, 600)).toBe(1200);
    // from the centre it is half the longer side
    expect(coverSide(150, 300, 300, 600)).toBe(600);
  });
  it('covers every corner for any start point', () => {
    for (const [px, py] of [[10, 20], [290, 580], [150, 40]]) {
      const half = coverSide(px, py, 300, 600) / 2;
      for (const [cx, cy] of [[0, 0], [300, 0], [0, 600], [300, 600]]) {
        expect(Math.max(Math.abs(cx - px), Math.abs(cy - py))).toBeLessThanOrEqual(half);
      }
    }
  });
  it('never returns zero', () => {
    expect(coverSide(0, 0, 0, 0)).toBeGreaterThan(0);
  });
});
