import { motion } from '../../design/tokens';
import { celebrationPlan, CONFETTI_GRID, CONFETTI_MS, makePieces, piecePose } from '../confettiPlan';

describe('makePieces', () => {
  it('makes motion.confettiPixels (36) pieces, the same every time', () => {
    const a = makePieces();
    expect(a).toHaveLength(motion.confettiPixels);
    expect(motion.confettiPixels).toBe(36);
    expect(makePieces()).toEqual(a);
  });
  it('keeps every piece a whole-point square that flies up and spreads both ways', () => {
    const a = makePieces();
    for (const p of a) {
      expect(Number.isInteger(p.size)).toBe(true);
      expect(p.size).toBeGreaterThanOrEqual(6);
      expect(p.vy).toBeLessThan(0);
      expect(p.delay).toBeGreaterThanOrEqual(0);
      expect(p.delay).toBeLessThan(0.25);
    }
    expect(a.some((p) => p.vx < 0)).toBe(true);
    expect(a.some((p) => p.vx > 0)).toBe(true);
  });
  it('cycles the colour indexes', () => {
    const a = makePieces(10, 5);
    expect(a.map((p) => p.colorIndex)).toEqual([0, 1, 2, 3, 4, 0, 1, 2, 3, 4]);
  });
});

describe('piecePose', () => {
  const piece = { vx: 90, vy: -300, size: 8, colorIndex: 0, delay: 0.1 };
  it('is hidden before it leaves and once it has landed (a hard cut)', () => {
    expect(piecePose(piece, 0).visible).toBe(false);
    expect(piecePose(piece, 0.1).visible).toBe(false);
    expect(piecePose(piece, 1).visible).toBe(false);
    expect(piecePose(piece, 0.5).visible).toBe(true);
  });
  it('rises first, then falls past its start', () => {
    const early = piecePose(piece, 0.25);
    const late = piecePose(piece, 0.95);
    expect(early.y).toBeLessThan(0);
    expect(late.y).toBeGreaterThan(early.y);
  });
  it('snaps to the pixel grid', () => {
    for (const p of [0.2, 0.33, 0.61, 0.9]) {
      const q = piecePose(piece, p);
      expect(Math.abs(q.x % CONFETTI_GRID)).toBe(0);
      expect(Math.abs(q.y % CONFETTI_GRID)).toBe(0);
    }
  });
});

describe('celebrationPlan', () => {
  it('plays only with full motion, and never makes anyone wait otherwise', () => {
    expect(celebrationPlan('full')).toEqual({ confetti: true, holdMs: CONFETTI_MS });
    for (const m of ['calm', 'reduced', 'shot'] as const) expect(celebrationPlan(m)).toEqual({ confetti: false, holdMs: 0 });
  });
});
