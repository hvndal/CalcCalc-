import { Rat } from './rat';

/** Calculator values. Exact kinds stay exact; `approx` is the only lossy one (always finite). */
export type Value =
  | { kind: 'rat'; r: Rat }
  | { kind: 'surd'; coef: Rat; radicand: bigint } // coef·√radicand, radicand squarefree > 1, coef ≠ 0
  | { kind: 'pi'; coef: Rat } // coef·π, coef ≠ 0
  | { kind: 'approx'; x: number }; // finite only

export type CalcErrorCode = 'empty' | 'syntax' | 'unbalanced' | 'divByZero' | 'domain' | 'overflow' | 'unknownFunction';
export type CalcResult = { ok: true; value: Value } | { ok: false; code: CalcErrorCode; pos?: number };

/** √n as a double, also for n beyond the double range (n = m·4^s → √m·2^s). */
export function bigSqrtNumber(n: bigint): number {
  const bits = n.toString(2).length;
  if (bits < 1000) return Math.sqrt(Number(n));
  const s = BigInt(((bits - 60) >> 1) << 1);
  return Math.sqrt(Number(n >> s)) * Math.pow(2, Number(s) / 2);
}

export const toApprox = (v: Value): number => {
  switch (v.kind) {
    case 'rat': return v.r.toNumber();
    case 'surd': return v.coef.toNumber() * bigSqrtNumber(v.radicand);
    case 'pi': return v.coef.toNumber() * Math.PI;
    case 'approx': return v.x;
  }
};

export const toRat = (v: Value): Rat | null => (v.kind === 'rat' ? v.r : null);
