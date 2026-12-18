/**
 * The printed working of the percentage and savings tasks (money screen), pure. The arithmetic is src/engine/percent.ts;
 * this only lays its exact results out as sums. Each line carries the i18n key of its name; the screen translates it.
 * `n` prints a plain number (exact, or marked ≈ when it had to be rounded); `m` prints money to the cent.
 */
import { Rat } from '../../engine/rat';
import type { Adjusted, PercentChange, Savings } from '../../engine/percent';
import { shownMoneyWorking, shownNumber, shownPercent } from './format';
import type { NumberSyntax } from '../../engine/numberSyntax';

export interface Sum { nameKey: string; sum: string }
type Fmt = (r: Rat) => string;

export const plainFmt = (syntax: NumberSyntax, places = 6): Fmt => (r) => shownNumber(r, syntax, places);
export const moneyWorkingFmt = (syntax: NumberSyntax): Fmt => (r) => shownMoneyWorking(r, syntax);

/** X% of Y. */
export function percentOfSums(pct: Rat, base: Rat, result: Rat, n: Fmt): Sum[] {
  return [{ nameKey: 'money.pct.name.of', sum: `${n(pct)} ÷ 100 × ${n(base)} = ${n(result)}` }];
}

/** X is what percent of Y: the part over the whole (kept as a fraction), then times 100. */
export function whatPercentSums(part: Rat, whole: Rat, ratio: Rat, percent: Rat, n: Fmt, syntax: NumberSyntax): Sum[] {
  const shown = ratio.isInt() ? n(ratio) : `${ratio.toString()} (${n(ratio)})`;
  return [
    { nameKey: 'money.pct.name.ratio', sum: `${n(part)} ÷ ${n(whole)} = ${shown}` },
    { nameKey: 'money.pct.name.percent', sum: `${n(ratio)} × 100 = ${shownPercent(percent, syntax)}` },
  ];
}

/** Percent change: the difference, then the difference over where it started. */
export function changeSums(from: Rat, to: Rat, c: PercentChange, n: Fmt, syntax: NumberSyntax): Sum[] {
  return [
    { nameKey: 'money.pct.name.difference', sum: `${n(to)} − ${n(from)} = ${n(c.change)}` },
    { nameKey: 'money.pct.name.percent', sum: `${n(c.change)} ÷ ${n(from)} × 100 = ${shownPercent(c.percent, syntax)}` },
  ];
}

/** Add or take off a percentage: that share of the number, then the number plus or minus it. */
export function adjustSums(base: Rat, pct: Rat, a: Adjusted, direction: 'add' | 'subtract', n: Fmt): Sum[] {
  return [
    { nameKey: 'money.pct.name.amount', sum: `${n(base)} × ${n(pct)}% = ${n(a.amount)}` },
    { nameKey: 'money.pct.name.result', sum: `${n(base)} ${direction === 'add' ? '+' : '−'} ${n(a.amount)} = ${n(a.result)}` },
  ];
}

/**
 * One or two discounts, one after the other, then tax on what is left. `w` prints the money inside the working
 * (`moneyWorkingFmt`), not to the cent: a step rounded to the cent would not add up to the next one.
 */
export function savingsSums(s: Savings, taxPct: Rat, n: Fmt, w: Fmt, syntax: NumberSyntax): Sum[] {
  const out: Sum[] = [];
  s.steps.forEach((st, i) => {
    out.push({ nameKey: i === 0 ? 'money.save.name.first' : 'money.save.name.next', sum: `${w(st.before)} × ${n(st.pct)}% = ${w(st.off)}` });
    out.push({ nameKey: 'money.after', sum: `${w(st.before)} − ${w(st.off)} = ${w(st.after)}` });
  });
  if (s.steps.length > 1) {
    out.push({ nameKey: 'money.save.name.together', sum: `${w(s.saved)} ÷ ${w(s.price)} × 100 = ${shownPercent(s.effectivePct, syntax, 2)}` });
  }
  if (taxPct.sign() !== 0) {
    out.push({ nameKey: 'money.final', sum: `${w(s.discounted)} + ${n(taxPct)}% = ${w(s.final)}` });
  }
  return out;
}
