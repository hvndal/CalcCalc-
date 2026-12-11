import { calculate } from '../../engine/parse';
import { formatValue, type DecimalForm } from '../../engine/format';
import { decimalSign, decimalSpoken } from '../decimalText';

const t = (key: string, vars: Record<string, string> = {}) =>
  ({ 'calc.repeating': '{{value}} repeating', 'calc.repeatingPart': '{{value}}, then {{digits}} repeating' } as Record<string, string>)[key]
    .replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k]);

const decimalOf = (expr: string): DecimalForm => {
  const r = calculate(expr);
  if (!r.ok) throw new Error(`cannot evaluate ${expr}`);
  return formatValue(r.value).decimal;
};

describe('decimal line', () => {
  it('uses = for a terminating decimal', () => {
    const d = decimalOf('1÷4+3÷8');
    expect(d).toMatchObject({ lead: '0.625', repeat: '' });
    expect(decimalSign(d)).toBe('=');
    expect(decimalSpoken(d, t)).toBe('= 0.625');
  });
  it('uses = and names the bar for a repeating decimal', () => {
    const third = decimalOf('1÷3');
    expect(third).toMatchObject({ lead: '0.', repeat: '3' });
    expect(decimalSign(third)).toBe('=');
    expect(decimalSpoken(third, t)).toBe('= 0.3 repeating');
    expect(decimalSpoken(decimalOf('22÷7'), t)).toBe('= 3.142857 repeating');
  });
  it('says which digits repeat when only the tail does', () => {
    expect(decimalSpoken(decimalOf('1÷6'), t)).toBe('= 0.1, then 6 repeating');
  });
  it('keeps ≈ when the digits are cut off or the value is irrational', () => {
    const long = decimalOf('1÷17'); // period 16 is longer than the digits shown
    expect(long.ellipsis).toBe(true);
    expect(decimalSign(long)).toBe('≈');
    expect(decimalSpoken(long, t)).toBe('≈ 0.058823529411…');
    expect(decimalSign({ lead: '1.414213562373', repeat: '', ellipsis: false, approx: true })).toBe('≈');
  });
});
