import { formatValue } from '../../../engine/format';
import { resolveNumberSyntax } from '../../../engine/numberSyntax';
import { calculate } from '../../../engine/parse';
import { displayExpr, negateExpr } from '../answerLine';
import { endsOpen, equalsFeel, equalsPlan, isGentle, pressKey, type EntryKey, type Line } from '../entry';
import { placeMenu } from '../menuPlace';

const en = resolveNumberSyntax('en');
const value = (e: string) => {
  const r = calculate(e, { syntax: en });
  return r.ok ? formatValue(r.value, en).plain : r.code;
};
const type = (from: Line, ...keys: (string | EntryKey)[]) =>
  keys.reduce<Line>((line, k) => pressKey(line, typeof k === 'string' ? { ins: k } : k), from);
const answered = (expr: string): Line => ({ expr, committed: true });

describe('the keys above the keypad', () => {
  it('type things the engine reads', () => {
    expect(value(type({ expr: '', committed: false }, '2', '^', '3').expr)).toBe('8');
    expect(value(type({ expr: '', committed: false }, '√', '9').expr)).toBe('3');
    expect(value(type({ expr: '', committed: false }, '(', '1', '+', '2', ')', '×', '3').expr)).toBe('9');
    expect(value(type({ expr: '', committed: false }, '3', '/', '4').expr)).toBe('3/4');
  });

  it('start fresh after an answer for a root or a bracket, as a digit does', () => {
    for (const k of ['7', '√', '(']) expect(type(answered('12'), k)).toEqual({ expr: k, committed: false });
  });

  it.each([
    ['2/3', '^', '2', '4/9'],
    ['−2', '^', '2', '4'],
    ['1 1/2', '^', '2', '9/4'],
    ['1 1/2', '/', '3', '1/2'],
    ['1/2', '%', '', '1/200'],
    ['12', '^', '2', '144'],
    ['1/2', '×', '3', '3/2'],
  ])('an operator after the answer %s acts on the whole answer (%s%s)', (answer, op, then, want) => {
    const line = type(answered(answer), op, ...(then ? [then] : []));
    expect(value(line.expr)).toBe(want);
  });

  it('± never puts a minus under a root', () => {
    expect(value(negateExpr('√9'))).toBe('-3');
    expect(value(negateExpr('2+√9'))).toBe('-1');
    expect(negateExpr(negateExpr('2+√9'))).toBe('2+√9');
    expect(negateExpr('√2')).toBe('−√2');
    expect(value(`${negateExpr('2+√')}9`)).toBe('-1');
    expect(endsOpen('2+√', '.')).toBe(true);
  });
});

describe('"=" on an unfinished line, with number help or the calm view', () => {
  const plan = (e: string) => equalsPlan(calculate(e, { syntax: en }));

  it.each(['2+', '2^', '√', '5×(', '7÷'])('%s makes no error sound or haptic and is not marked', (e) => {
    expect(equalsFeel(plan(e), true)).toBe('key');
    expect(isGentle(plan(e), true)).toBe(true);
    expect(equalsFeel(plan(e), false)).toBe('error');
  });

  it('a finished sum that cannot be done still says so', () => {
    expect(equalsFeel(plan('1÷0'), true)).toBe('error');
    expect(equalsFeel(plan('1+1'), true)).toBe('land');
  });
});

describe('the line as the display writes it', () => {
  it.each([
    ['1243+1194', '1,243 + 1,194'],
    ['1/3 + 1/6', '1/3 + 1/6'],
    ['−5×−2', '−5 × −2'],
    ['1234.5678-2', '1,234.5678 - 2'],
    ['1,243+2', '1,243 + 2'],
    ['2+', '2 + '],
    ['1 1/2÷4', '1 1/2 ÷ 4'],
  ])('%s reads as %s', (typed, shown) => expect(displayExpr(typed, en)).toBe(shown));

  it('never changes what the line means', () => {
    for (const lang of ['en', 'de', 'fr', 'en-IN']) {
      const syntax = resolveNumberSyntax(lang);
      for (const e of ['1234567+89', `12345${syntax.decimal}6789×2`, '100000÷3', '2^−1234+1234', '50000%×2']) {
        const a = calculate(e, { syntax });
        const b = calculate(displayExpr(e, syntax), { syntax });
        expect(a.ok && b.ok && formatValue(a.value, syntax).plain === formatValue(b.value, syntax).plain).toBe(true);
      }
    }
  });
});

describe('where the hold menu opens', () => {
  const card = { x: 20, y: 160, width: 362, height: 200 };
  const menu = { width: 220, height: 290 };

  it('sits under the card, at its leading edge', () => {
    expect(placeMenu(card, { width: 402, height: 874 }, menu, false)).toMatchObject({ x: 20, y: 378 });
    expect(placeMenu(card, { width: 402, height: 874 }, menu, true)).toMatchObject({ x: 162, y: 378 });
  });

  it('stays on the page when there is little room', () => {
    const at = placeMenu(card, { width: 375, height: 500 }, menu, false);
    expect(at.y + menu.height).toBeLessThanOrEqual(500);
    expect(placeMenu(card, { width: 375, height: 200 }, menu, false).maxHeight).toBe(184);
  });
});
