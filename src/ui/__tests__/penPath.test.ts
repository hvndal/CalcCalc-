import { antiCoeffs, areaPath, curvePath, dashFor, derivCoeffs, evalCoeffs, plotWindow, tangentCoeffs, toScreenX, toScreenY } from '../penPath';

const BOX = { w: 320, h: 180 };

describe('penPath', () => {
  it('evaluates a polynomial', () => {
    expect(evalCoeffs([5, -0.5, 3], 2)).toBe(5 - 1 + 12);
    expect(evalCoeffs([], 3)).toBe(0);
    expect(evalCoeffs([7], 100)).toBe(7);
  });

  it('differentiates and integrates', () => {
    expect(derivCoeffs([5, -0.5, 3])).toEqual([-0.5, 6]);
    expect(derivCoeffs([4])).toEqual([]);
    expect(antiCoeffs([-0.5, 6])).toEqual([0, -0.5, 3]);
  });

  it('builds the tangent line through the point', () => {
    const c = [5, -0.5, 3]; // 3x^2 - x/2 + 5, slope at 2 is 11.5, f(2) = 16
    const t = tangentCoeffs(c, 2);
    expect(evalCoeffs(t, 2)).toBeCloseTo(16);
    expect(t[1]).toBeCloseTo(11.5);
    expect(evalCoeffs(t, 3)).toBeCloseTo(16 + 11.5);
  });

  it('chooses a window that holds the anchors and the x axis', () => {
    const w = plotWindow([0, 0, 1]);
    expect(w.xMin).toBe(-4);
    expect(w.xMax).toBe(4);
    expect(w.yMin).toBeLessThan(0);
    expect(w.yMax).toBeGreaterThan(16);
    const wide = plotWindow([0, 1], [10]);
    expect(wide.xMax).toBe(11);
  });

  it('gives a flat curve some height and never returns NaN', () => {
    const w = plotWindow([3]);
    expect(w.yMax - w.yMin).toBeGreaterThan(1);
    const bad = plotWindow([0, 1], [NaN, Infinity]);
    for (const v of Object.values(bad)) expect(Number.isFinite(v)).toBe(true);
    const huge = plotWindow([0, 1], [1e9]);
    expect(huge.xMax - huge.xMin).toBeLessThanOrEqual(40);
  });

  it('maps the window onto the box, with y pointing down', () => {
    const win = { xMin: -4, xMax: 4, yMin: -2, yMax: 2 };
    expect(toScreenX(-4, win, BOX)).toBe(0);
    expect(toScreenX(4, win, BOX)).toBe(320);
    expect(toScreenY(2, win, BOX)).toBe(0);
    expect(toScreenY(-2, win, BOX)).toBe(180);
    expect(toScreenY(0, win, BOX)).toBe(90);
  });

  it('draws a curve as one open path with a length', () => {
    const win = plotWindow([0, 0, 1]);
    const { d, length } = curvePath([0, 0, 1], win, BOX, 24);
    expect(d.startsWith('M0 ')).toBe(true);
    expect(d.match(/M/g)).toHaveLength(1);
    expect(d.match(/L/g)).toHaveLength(24);
    expect(length).toBeGreaterThan(320);
  });

  it('keeps a huge curve finite so it can be clipped', () => {
    const win = { xMin: -4, xMax: 4, yMin: -1, yMax: 1 };
    const { d, length } = curvePath([0, 0, 0, 0, 0, 1e6], win, BOX, 12);
    expect(d).not.toMatch(/NaN|Infinity/);
    expect(Number.isFinite(length)).toBe(true);
  });

  it('closes the area under the curve', () => {
    const win = { xMin: -4, xMax: 4, yMin: -2, yMax: 10 };
    const d = areaPath([0, 1], 0, 3, win, BOX, 6);
    expect(d.startsWith('M160 ')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    expect(areaPath([0, 1], 3, 0, win, BOX, 6)).toBe(d); // limits in either order
  });

  it('chooses a dash that hides the whole path at one offset and shows it at zero', () => {
    expect(dashFor(100)).toBeGreaterThan(100);
    expect(dashFor(0)).toBeGreaterThan(0);
    expect(dashFor(NaN)).toBeGreaterThan(0);
  });
});
