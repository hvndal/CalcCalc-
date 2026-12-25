/**
 * Number help: the number that is on screen, as plain ASCII digits, for the aids that spell it, band it or picture it.
 * It reads what `formatValue` already wrote, so an aid can never show a different number from the answer. Pure.
 */
import { normalizeDigits, type Formatted } from '../../engine/format';
import type { NumberSyntax } from '../../engine/numberSyntax';

export type HelpNumber =
  /** int and frac are ASCII digits; frac is "" for a whole number. */
  | { kind: 'decimal'; negative: boolean; int: string; frac: string }
  /** whole is "" unless the screen shows a mixed number. */
  | { kind: 'fraction'; negative: boolean; whole: string; num: string; den: string };

type Syntax = Pick<NumberSyntax, 'decimal' | 'group' | 'digits'>;

const SPACES = /[\s\u00a0\u202f\u2009]/g;

function plain(text: string, syntax: Syntax): string {
  let out = '';
  for (const c of text) {
    const i = syntax.digits.indexOf(c);
    out += i >= 0 ? String(i) : c;
  }
  out = normalizeDigits(out, syntax as NumberSyntax).replace(SPACES, '');
  return syntax.group && !SPACES.test(syntax.group) ? out.split(syntax.group).join('') : out;
}

function decimalOf(text: string, syntax: Syntax): HelpNumber | null {
  let s = plain(text, syntax);
  const negative = s.startsWith('-') || s.startsWith('−');
  if (negative) s = s.slice(1);
  const cut = s.indexOf(syntax.decimal);
  const int = cut < 0 ? s : s.slice(0, cut);
  const frac = cut < 0 ? '' : s.slice(cut + 1);
  if (!/^\d+$/.test(int) || !/^\d*$/.test(frac)) return null;
  return { kind: 'decimal', negative: negative && /[1-9]/.test(int + frac), int, frac };
}

/**
 * The number in the given view, or null when it cannot be said or pictured exactly: a root or π in the exact view,
 * and any rounded, cut-off or repeating decimal. Callers hide the aid on null and keep the ordinary answer.
 */
export function helpNumber(shown: Formatted, view: 'exact' | 'decimal', syntax: Syntax): HelpNumber | null {
  if (view === 'exact') {
    const e = shown.exact;
    if (e.type === 'integer') return decimalOf(e.text, syntax);
    if (e.type === 'fraction' || e.type === 'mixed') {
      const whole = e.type === 'mixed' ? plain(e.whole, syntax) : '';
      const num = plain(e.num, syntax);
      const den = plain(e.den, syntax);
      return { kind: 'fraction', negative: e.negative, whole, num, den };
    }
    return null;
  }
  const d = shown.decimal;
  if (d.repeat !== '' || d.ellipsis || d.approx) return null;
  return decimalOf(d.lead, syntax);
}
