import { calculate } from '../parse';
import { formatValue } from '../format';
import { EN } from '../numberSyntax';

// An approximate answer that is shown with an exponent must read back, when typed again, as the same number.
describe('exponent answers read back as the same number', () => {
  it.each([1e21, -6.2e-9, 3.5e30, 4.4e-12])('%p', (x) => {
    const shown = formatValue({ kind: 'approx', x }, EN, {}).plain;
    expect(shown).not.toMatch(/e[+-]?\d/);
    const back: any = calculate(shown);
    expect(back.ok).toBe(true);
    const v = back.value;
    expect(v.kind).toBe('rat');
    const num = Number(v.r.n) / Number(v.r.d);
    expect(Math.abs(num - x) / Math.abs(x)).toBeLessThan(1e-9);
  });
});
