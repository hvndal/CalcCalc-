import type { DecimalForm } from '../engine/format';

/** '=' when the decimal shown is the whole value (terminating, or repeating with its bar); '≈' when rounded or cut off. */
export function decimalSign(d: DecimalForm): '=' | '≈' {
  return d.approx || d.ellipsis ? '≈' : '=';
}

type Translate = (key: string, vars?: Record<string, string>) => string;

/**
 * What a screen reader says for a decimal: "= 0.25", "≈ 0.058823529411…", "= 0.3 repeating",
 * "= 0.1, then 6 repeating". The bar itself is drawn, so it has to be put into words here.
 */
export function decimalSpoken(d: DecimalForm, t: Translate): string {
  const sign = decimalSign(d);
  if (d.repeat === '') return `${sign} ${d.lead}${d.ellipsis ? '…' : ''}`;
  // "0." + "3": the whole fractional part repeats. "0.1" + "6": only the tail does.
  const wholeTail = !/\d$/.test(d.lead);
  return `${sign} ${wholeTail ? t('calc.repeating', { value: d.lead + d.repeat }) : t('calc.repeatingPart', { value: d.lead, digits: d.repeat })}`;
}
