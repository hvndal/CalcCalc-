/**
 * Plain words for the calculus engine's rules (one step at a time). Pure: keys only, no React.
 * The same rule id means different things when differentiating and integrating, so words are kept per operation.
 */
import type { Rule, Step } from '../../engine/calculus';

/** d: a derivative (differentiate, nthDerivative, partial). i: an integral. */
export type Op = 'd' | 'i';

/** Every rule the engine can return, and for which operation. A new rule id fails the type check until it is listed. */
export const RULE_OPS: Record<Rule, readonly Op[]> = {
  constant: ['d', 'i'],
  identity: ['d'],
  power: ['d', 'i'],
  'constant-multiple': ['d', 'i'],
  sum: ['d', 'i'],
  product: ['d'],
  quotient: ['d'],
  chain: ['d'],
  exponential: ['d'],
  logarithmic: ['d'],
  trig: ['d'],
  'inverse-trig': ['d'],
  abs: ['d'],
  partial: ['d'],
  repeat: ['d'],
  table: ['i'],
  linear: ['i'],
  substitution: ['i'],
  parts: ['i'],
  'partial-fractions': ['i'],
  'trig-power': ['i'],
  rewrite: ['i'],
};

/** Rules with their own reason for going first; the rest share one. */
export const FIRST_RULES: readonly Rule[] = ['sum', 'product', 'quotient', 'chain', 'constant-multiple', 'partial', 'repeat', 'substitution', 'parts'];

export interface StepKeys {
  words: string;
  whyTitle: string;
  why: string;
}

/** The i18n keys for step `index` of `total`. An unknown rule or operation falls back to words that fit any step. */
export function stepKeys(op: Op, rule: Rule, index: number, total: number): StepKeys {
  const words = RULE_OPS[rule]?.includes(op) ? `lab.steps.${op}.${rule}` : 'lab.steps.fallback';
  if (total === 1) return { words, whyTitle: 'lab.steps.whyRule', why: 'lab.steps.only' };
  if (index === 0) return { words, whyTitle: 'lab.steps.whyFirst', why: `lab.steps.first.${FIRST_RULES.includes(rule) ? rule : 'whole'}` };
  return { words, whyTitle: 'lab.steps.whyNow', why: rule === 'repeat' ? 'lab.steps.nextOrder' : 'lab.steps.inside' };
}

/** The engine's two sentences that sit where an expression should be. */
const PROSE: Record<string, string> = {
  'integrate by parts twice and solve for the integral (it reappears on the right-hand side)': 'lab.steps.partsTwice',
  'power-reducing identities sin² = (1 − cos 2θ)/2, cos² = (1 + cos 2θ)/2': 'lab.steps.halveAngle',
};

/**
 * The working line as it is shown: English sentences the engine puts in `from`/`to` are swapped for translated ones.
 * `partial` names what a partial derivative's first line does (the engine writes that one in English too).
 */
export function stepLine(s: Step, tr: (key: string) => string, partial?: string): string {
  const side = (x: string) => (PROSE[x] ? tr(PROSE[x]) : x);
  return `${side(s.from)}  →  ${s.rule === 'partial' && partial ? partial : side(s.to)}`;
}
