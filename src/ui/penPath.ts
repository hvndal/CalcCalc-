/**
 * Plotting a polynomial as an SVG path, and how long that path is (for drawing it as a pen stroke). Pure, so it can
 * be tested. Coefficients are plain numbers, lowest power first; the exact (Rat) values are converted by the caller.
 */

export interface Window { xMin: number; xMax: number; yMin: number; yMax: number }

/** The value of the polynomial at x. */
export function evalCoeffs(coeffs: readonly number[], x: number): number {
  let y = 0;
  for (let i = coeffs.length - 1; i >= 0; i--) y = y * x + coeffs[i];
  return y;
}

export const derivCoeffs = (c: readonly number[]): number[] => c.slice(1).map((v, i) => v * (i + 1));
export const antiCoeffs = (c: readonly number[]): number[] => [0, ...c.map((v, i) => v / (i + 1))];

/** The line y = slope * (x - x0) + f(x0), as coefficients. */
export function tangentCoeffs(c: readonly number[], x0: number): number[] {
  const slope = evalCoeffs(derivCoeffs(c), x0);
  return [evalCoeffs(c, x0) - slope * x0, slope];
}

/**
 * The part of the plane to show: x from -4 to 4 widened to hold every anchor (the tangent point, the integral's
 * limits) with a margin; y wide enough for the main curve over that x range, and for the x axis. A flat curve gets a
 * little height so it does not collapse to a line. Always finite.
 */
export function plotWindow(main: readonly number[], anchors: readonly number[] = []): Window {
  let xMin = -4;
  let xMax = 4;
  for (const a of anchors) {
    if (!Number.isFinite(a)) continue;
    xMin = Math.min(xMin, a - 1);
    xMax = Math.max(xMax, a + 1);
  }
  // keep it readable: never wider than 40 units
  if (xMax - xMin > 40) { const mid = (xMin + xMax) / 2; xMin = mid - 20; xMax = mid + 20; }
  let lo = 0;
  let hi = 0;
  const N = 48;
  for (let i = 0; i <= N; i++) {
    const y = evalCoeffs(main, xMin + ((xMax - xMin) * i) / N);
    if (!Number.isFinite(y)) continue;
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  if (hi - lo < 1) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.12;
  return { xMin, xMax, yMin: lo - pad, yMax: hi + pad };
}

export interface Box { w: number; h: number }

const px = (v: number, a: number, b: number, size: number) => ((v - a) / (b - a)) * size;
const fix = (n: number) => Math.round(n * 100) / 100;
/** Far outside the picture is clipped anyway; this only stops a huge number from becoming Infinity or NaN. */
const clampY = (y: number, box: Box) => Math.max(-4 * box.h, Math.min(5 * box.h, y));

/** Screen y (down) for a value y in the window. */
export const toScreenY = (y: number, win: Window, box: Box) => box.h - px(y, win.yMin, win.yMax, box.h);
export const toScreenX = (x: number, win: Window, box: Box) => px(x, win.xMin, win.xMax, box.w);

/** The curve as a single open path across the window. Returns the path text and its length in the same units. */
export function curvePath(coeffs: readonly number[], win: Window, box: Box, samples = 96): { d: string; length: number } {
  let d = '';
  let length = 0;
  let px0 = 0;
  let py0 = 0;
  for (let i = 0; i <= samples; i++) {
    const x = win.xMin + ((win.xMax - win.xMin) * i) / samples;
    const sx = toScreenX(x, win, box);
    const sy = clampY(toScreenY(evalCoeffs(coeffs, x), win, box), box);
    d += `${i === 0 ? 'M' : ' L'}${fix(sx)} ${fix(sy)}`;
    if (i > 0) length += Math.hypot(sx - px0, sy - py0);
    px0 = sx;
    py0 = sy;
  }
  return { d, length };
}

/** The area between the curve and the x axis from lo to hi, as a closed path. */
export function areaPath(coeffs: readonly number[], lo: number, hi: number, win: Window, box: Box, samples = 48): string {
  const a = Math.min(lo, hi);
  const b = Math.max(lo, hi);
  const y0 = toScreenY(0, win, box);
  let d = `M${fix(toScreenX(a, win, box))} ${fix(y0)}`;
  for (let i = 0; i <= samples; i++) {
    const x = a + ((b - a) * i) / samples;
    d += ` L${fix(toScreenX(x, win, box))} ${fix(clampY(toScreenY(evalCoeffs(coeffs, x), win, box), box))}`;
  }
  return `${d} L${fix(toScreenX(b, win, box))} ${fix(y0)} Z`;
}

/** The dash length that hides a path of this length completely at offset = dash and shows all of it at 0. */
export function dashFor(length: number): number {
  const len = Number.isFinite(length) ? length : 1;
  return Math.ceil(Math.max(1, len) * 1.05) + 2;
}
