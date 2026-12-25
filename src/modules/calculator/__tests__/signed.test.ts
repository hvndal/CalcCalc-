import { calculate } from '../../../engine/parse';
import { formatValue } from '../../../engine/format';
import { resolveNumberSyntax } from '../../../engine/numberSyntax';
import { negateExpr } from '../answerLine';
import { pressKey, type Line } from '../entry';

const syntax = resolveNumberSyntax('en');
const value = (expr: string) => {
  const r = calculate(expr, { syntax });
  if (!r.ok) throw new Error(`${expr}: ${r.code}`);
  return formatValue(r.value, syntax).plain;
};
const press = (line: Line, ...keys: string[]) => keys.reduce((l, k) => pressKey(l, k === '±' ? { fn: 'neg' } : k === 'del' ? { fn: 'del' } : { ins: k }), line);
const answered = (sum: string): Line => ({ expr: value(sum), committed: true });

describe('± on an answer keeps it one number', () => {
  it.each([
    ['2/3', ['^', '2'], '4/9'],
    ['4', ['^', '2'], '16'],
    ['2/3', ['%'], value('(−2/3)%')],
  ])('%s = ± then %j', (sum, keys, want) => {
    expect(value(press(answered(sum as string), '±', ...(keys as string[])).expr)).toBe(want);
  });

  it('twice over is still the answer', () => {
    expect(value(press(answered('2/3'), '±', '±', '^', '2').expr)).toBe('4/9');
  });

  it('a digit or delete after it goes back to plain typing', () => {
    expect(press(answered('4'), '±', '2').signed).toBeUndefined();
    expect(press(answered('4'), '±', 'del').signed).toBeUndefined();
  });
});

describe('% on a root or π answer takes all of it', () => {
  it.each(['√2', '2√3', '100000√3'])('%s', (sum) => {
    const answer = value(sum);
    expect(press(answered(sum), '%').expr).toBe(`(${answer})%`);
    expect(value(press(answered(sum), '%').expr)).toBe(value(`(${sum})%`));
  });
});

describe('± on a line that ends in √', () => {
  const after = (line: string, rest: string) => value(negateExpr(line) + rest);
  it('keeps a subtracting minus', () => {
    expect(negateExpr('5−√')).toBe('5−−√');
    expect(after('5−√', '9')).toBe('8');
  });
  it('signs the root, not the number before it', () => {
    expect(negateExpr('9√')).toBe('9×−√');
    expect(after('9√', '4')).toBe(value('−18'));
  });
  it('comes off again', () => {
    expect(negateExpr(negateExpr('5−√'))).toBe('5−√');
    expect(negateExpr('√')).toBe('−√');
    expect(negateExpr('−√')).toBe('√');
  });
});
