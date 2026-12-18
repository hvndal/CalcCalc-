import { decimalHero, negateExpr, percentLine } from '../answerLine';
import { calculate } from '../../../engine/parse';
import { formatValue } from '../../../engine/format';

const val = (e: string) => { const r = calculate(e); return r.ok ? formatValue(r.value).plain : r.code; };

describe('negateExpr', () => {
  it('starts an empty line with a minus', () => expect(negateExpr('')).toBe('−'));
  it('flips an answer on screen both ways', () => {
    expect(negateExpr('7/8')).toBe('−7/8');
    expect(negateExpr('−7/8')).toBe('7/8');
    expect(negateExpr('-12')).toBe('12');
    expect(negateExpr('3.5')).toBe('−3.5');
  });
  it('flips the number being typed in a longer sum, and back', () => {
    expect(negateExpr('3+4')).toBe('3+(−4)');
    expect(negateExpr('3+(−4)')).toBe('3+4');
    expect(negateExpr('2×1/3')).toBe('2×1/(−3)');
  });
  it('gives an open end something to continue with', () => {
    expect(negateExpr('3+')).toBe('3+−');
    expect(negateExpr('3+−')).toBe('3+');
    expect(negateExpr('2×(')).toBe('2×(−');
  });
  it('wraps a bracket or percent end', () => {
    expect(negateExpr('(1+2)')).toBe('−((1+2))');
    expect(negateExpr('−((1+2))')).toBe('(1+2)');
    expect(negateExpr('−(1+2)')).toBe('1+2');
    expect(negateExpr('50%')).toBe('−(50%)');
  });
  it('does not unwrap a minus that does not cover the whole line', () => expect(negateExpr('−(1)+(2)')).toBe('−(−(1)+(2))'));
  it('always leaves a line the engine can read, with the opposite value', () => {
    for (const e of ['7/8', '3+4', '10÷4', '(1+2)×3', '2×1/3']) {
      const flipped = negateExpr(e);
      expect(val(flipped)).not.toBe('syntax');
      expect(negateExpr(negateExpr(e))).toBe(e);
    }
    expect(val(negateExpr('7/8'))).toBe('-7/8');
    expect(val(negateExpr('3+4'))).toBe('-1');
  });
});

describe('decimalHero / percentLine', () => {
  const d = (lead: string, repeat = '', ellipsis = false, approx = false) => ({ lead, repeat, ellipsis, approx });
  it('writes the decimal on one line', () => {
    expect(decimalHero(d('0.875'))).toBe('0.875');
    expect(decimalHero(d('0.', '3'))).toBe('0.3');
    expect(decimalHero(d('0.058823', '', true))).toBe('0.058823…');
  });
  it('gives a percent only when it ends', () => {
    expect(percentLine(d('87.5'))).toBe('87.5%');
    expect(percentLine(d('33.', '3'))).toBeNull();
    expect(percentLine(d('5.8', '', true))).toBeNull();
    expect(percentLine(d('1.41', '', false, true))).toBeNull();
  });
});
