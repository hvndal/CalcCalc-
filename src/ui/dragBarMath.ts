/** The maths of a drag bar (pure, tested): a value on a track, snapped to a step, and back. */

/** Round `v` to the nearest `step` from `min`, then keep it inside [min, max]. Steps that are not exact floats come out clean. */
export function snapValue(v: number, min: number, max: number, step: number): number {
  if (!(max > min) || !(step > 0)) return min;
  const n = Math.round((Math.min(max, Math.max(min, v)) - min) / step);
  const out = min + n * step;
  const digits = Math.min(10, (String(step).split('.')[1] ?? '').length);
  return Math.min(max, Math.max(min, Number(out.toFixed(digits))));
}

/** Where a value sits on the track: 0 at `min`, 1 at `max`. */
export function fractionOf(v: number, min: number, max: number): number {
  if (!(max > min)) return 0;
  return Math.min(1, Math.max(0, (v - min) / (max - min)));
}

/** The value under a horizontal position `x` on a track of `usable` points (the thumb centre travels the whole track). */
export function valueAtX(x: number, usable: number, min: number, max: number, step: number): number {
  if (!(usable > 0)) return min;
  return snapValue(min + (Math.min(usable, Math.max(0, x)) / usable) * (max - min), min, max, step);
}

/** One step up or down, kept on the track. */
export function nudgeValue(v: number, dir: 1 | -1, min: number, max: number, step: number): number {
  return snapValue(v + dir * step, min, max, step);
}

/** Tick positions (as values): every `every` from `min` through `max`. At most 40 so a fine step cannot flood the track. */
export function tickValues(min: number, max: number, every: number): number[] {
  if (!(every > 0) || !(max > min)) return [];
  const out: number[] = [];
  for (let i = 0; out.length < 40; i++) {
    const v = snapValue(min + i * every, min, max + every, every);
    if (v > max) break;
    out.push(v);
  }
  return out;
}
