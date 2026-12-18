import { deleteLast, endsOpen, equalsFeel, equalsPlan, errorKey, SHAKE_STEPS } from '../entry';
import { calculate } from '../../../engine/parse';

describe('deleteLast', () => {
  it('removes one digit of a number', () => expect(deleteLast('12+345')).toBe('12+34'));
  it('removes an operator whole', () => expect(deleteLast('3+')).toBe('3'));
  it('removes a bracket', () => expect(deleteLast('2×(')).toBe('2×'));
  it('removes the percent sign', () => expect(deleteLast('50%')).toBe('50'));
  it('removes trailing spaces with the token', () => expect(deleteLast('1 + 2 ')).toBe('1 +'));
  it('leaves an empty line empty', () => { expect(deleteLast('')).toBe(''); expect(deleteLast('  ')).toBe(''); });
  it('empties a single character', () => expect(deleteLast('7')).toBe(''));
});

describe('endsOpen', () => {
  it.each(['3+', '3−', '3×', '3÷', '3/', '(', '2×(', '4.'])('"%s" is still being typed', (s) => expect(endsOpen(s, '.')).toBe(true));
  it.each(['3', '(3)', '50%', '1/3', ''])('"%s" is not open', (s) => expect(endsOpen(s, '.')).toBe(false));
  it('uses the decimal mark of the language', () => { expect(endsOpen('4,', ',')).toBe(true); expect(endsOpen('4,', '.')).toBe(false); });
});

describe('equalsPlan', () => {
  it('answers a valid sum', () => expect(equalsPlan(calculate('1/3+1/6'))).toEqual({ kind: 'answer' }));
  it('names the error for a dangling operator', () => {
    const p = equalsPlan(calculate('3+'));
    expect(p.kind).toBe('error');
  });
  it('does nothing on an empty line', () => expect(equalsPlan(calculate(''))).toEqual({ kind: 'nothing' }));
  it('names divide by zero', () => {
    const p = equalsPlan(calculate('1/0'));
    expect(p.kind).toBe('error');
    if (p.kind === 'error') expect(errorKey(p.code)).toBe('calc.error.divZero');
  });
});

describe('equalsFeel', () => {
  it('gives exactly one haptic kind per outcome', () => {
    expect(equalsFeel({ kind: 'answer' })).toBe('land');
    expect(equalsFeel({ kind: 'error', code: 'syntax' })).toBe('error');
    expect(equalsFeel({ kind: 'nothing' })).toBe('key');
  });
});

describe('errorKey', () => {
  it('falls back to "can\'t read that"', () => { expect(errorKey('syntax')).toBe('calc.error.syntax'); expect(errorKey('unbalanced')).toBe('calc.error.syntax'); });
  it('knows too big', () => expect(errorKey('overflow')).toBe('calc.error.overflow'));
});

describe('shake', () => {
  it('moves at most 2 pt and ends at rest', () => {
    expect(Math.max(...SHAKE_STEPS.map(Math.abs))).toBe(2);
    expect(SHAKE_STEPS[SHAKE_STEPS.length - 1]).toBe(0);
  });
});
