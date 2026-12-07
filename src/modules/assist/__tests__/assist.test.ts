import { EN, resolveNumberSyntax } from '../../../engine/numberSyntax';
import { calculate, formatValue } from '../../../engine';
import {
  ballpark, ballparkIfUseful, numberLine,
  digitsOf, isReordering, findLookalike, numbersIn,
  placeValueParts, speechText, SAY_KEYS, whyCardFor, WHY_CARDS, type SayWords,
} from '..';

const DE = resolveNumberSyntax('de');
const HI = resolveNumberSyntax('hi');

describe('placeValueParts', () => {
  it('bands a grouped number, ones group last', () => {
    expect(placeValueParts('1,234,567.89', EN)).toEqual({
      sign: '',
      groups: [{ text: '1', band: 2 }, { text: '234', band: 1 }, { text: '567', band: 0 }],
      fraction: '89',
    });
  });
  it('accepts an ungrouped number and a unicode minus', () => {
    expect(placeValueParts('−1234567', EN)).toEqual({
      sign: '−',
      groups: [{ text: '1', band: 2 }, { text: '234', band: 1 }, { text: '567', band: 0 }],
      fraction: '',
    });
  });
  it('follows the locale: German separators, Indian 3;2 grouping', () => {
    expect(placeValueParts('1.234,5', DE)?.groups.map((g) => g.text)).toEqual(['1', '234']);
    expect(placeValueParts('1.234,5', DE)?.fraction).toBe('5');
    expect(placeValueParts('12,34,567', HI)?.groups.map((g) => g.text)).toEqual(['12', '34', '567']);
  });
  it('handles space-grouped locales and small numbers', () => {
    expect(placeValueParts('1 234 567', resolveNumberSyntax('fr'))?.groups).toHaveLength(3);
    expect(placeValueParts('42', EN)?.groups).toEqual([{ text: '42', band: 0 }]);
    expect(placeValueParts('.5', EN)).toEqual({ sign: '', groups: [{ text: '0', band: 0 }], fraction: '5' });
  });
  it('returns null for anything that is not one plain number', () => {
    for (const bad of ['', '3/4', '1 + 2', 'abc', '1e5', '-']) expect(placeValueParts(bad, EN)).toBeNull();
  });
});

describe('ballpark', () => {
  it('rounds to one leading digit, two when it starts with 1', () => {
    expect(ballpark(437)).toBe(400);
    expect(ballpark(1437)).toBe(1400);
    expect(ballpark(86.4)).toBe(90);
    expect(ballpark(0.0437)).toBe(0.04);
    expect(ballpark(0.3)).toBe(0.3);
    expect(ballpark(-2650)).toBe(-3000);
    expect(ballpark(0)).toBe(0);
    expect(ballpark(999)).toBe(1000);
  });
  it('is only offered when it says something new', () => {
    expect(ballparkIfUseful(400)).toBeNull();
    expect(ballparkIfUseful(7)).toBeNull();
    expect(ballparkIfUseful(437)).toBe(400);
    expect(ballparkIfUseful(28.8)).toBe(30);
    expect(ballparkIfUseful(Infinity)).toBeNull();
  });
});

describe('numberLine', () => {
  it('runs from 0 to the next power of ten', () => {
    expect(numberLine(437)).toEqual({ min: 0, max: 1000, at: 0.437, ticks: [0, 500, 1000] });
    expect(numberLine(1000)).toMatchObject({ max: 1000, at: 1 });
    expect(numberLine(0.25)).toMatchObject({ min: 0, max: 1, at: 0.25 });
    expect(numberLine(0)).toMatchObject({ min: 0, max: 1, at: 0 });
  });
  it('mirrors for negatives and rejects non-numbers', () => {
    expect(numberLine(-50)).toEqual({ min: -100, max: 100, at: 0.25, ticks: [-100, 0, 100] });
    expect(numberLine(NaN)).toBeNull();
  });
});

describe('copy check', () => {
  it('spots the same digits in a different order', () => {
    expect(isReordering('1,243', '1,234')).toBe(true);
    expect(isReordering('86.40', '84.60')).toBe(true);
    expect(isReordering('1,234', '1,234')).toBe(false);
    expect(isReordering('1234', '12345')).toBe(false);
    expect(isReordering('1123', '1223')).toBe(false);
    expect(isReordering('12', '21')).toBe(false);
  });
  it('finds the most recent lookalike on the tape', () => {
    expect(findLookalike('1,243', ['500', '1,234', '77'])).toBe('1,234');
    expect(findLookalike('1,243', ['500', '77'])).toBeNull();
    expect(digitsOf('−1 234,50')).toBe('123450');
  });
  it('pulls the numbers out of an expression', () => {
    expect(numbersIn('12.5 + 1,234 × (7 − 3/4)')).toEqual(['12.5', '1,234', '7', '3', '4']);
  });
});

describe('speechText', () => {
  const words = Object.fromEntries(Object.keys(SAY_KEYS).map((k) => [k, k])) as SayWords;
  it('reads operators as words and drops grouping marks', () => {
    expect(speechText('1,234.5 + 3/4', words, EN)).toBe('1234.5 plus 3 over 4');
    expect(speechText('2 × (3 + 4) ÷ 5', words, EN)).toBe('2 times open 3 plus 4 close divide 5');
    expect(speechText('1.234,5 − 2', words, DE)).toBe('1234,5 minus 2');
  });
  it('reads a leading or post-operator minus as negative', () => {
    expect(speechText('−5 + 3', words, EN)).toBe('negative 5 plus 3');
    expect(speechText('4 × −2', words, EN)).toBe('4 times negative 2');
    expect(speechText('(−1)^2', words, EN)).toBe('open negative 1 close power 2');
  });
  it('handles ratios, percent, pi, results', () => {
    expect(speechText('3:5', words, EN)).toBe('3 to 5');
    expect(speechText('15% × 80 = 12', words, EN)).toBe('15 percent times 80 equals 12');
    expect(speechText('2π ≈ 6.28', words, EN)).toBe('2 pi about 6.28');
  });
});

describe('why cards', () => {
  it('resolves ascii and typographic variants to the same card', () => {
    expect(whyCardFor('-')).toBe(whyCardFor('−'));
    expect(whyCardFor('*')).toBe(whyCardFor('×'));
    expect(whyCardFor('(')).toBe(WHY_CARDS['( )']);
    expect(whyCardFor('?')).toBeNull();
  });
  it('every example is something the engine can work out', () => {
    for (const [symbol, c] of Object.entries(WHY_CARDS)) {
      if (symbol === ':') continue; // ratios belong to the Fractions module, not the calculator grammar
      expect(calculate(c.example, { syntax: EN })).toMatchObject({ ok: true });
    }
  });
});

describe('Assist never changes an answer', () => {
  // The helpers above only read strings and numbers; this pins the rule that the engine result
  // and its plain text are the same before and after every helper has run on them.
  const plainOf = (input: string) => {
    const res = calculate(input, { syntax: EN });
    if (!res.ok) throw new Error(`${input}: ${res.code}`);
    return formatValue(res.value, EN, {});
  };
  const inputs = ['1/3 + 1/6', '2 × (3 + 4) ÷ 5', '1 ÷ 7', '1234.5 × 1000', '15% × 80'];
  it.each(inputs)('%s', (input) => {
    const words = Object.fromEntries(Object.keys(SAY_KEYS).map((k) => [k, k])) as SayWords;
    const before = plainOf(input);
    placeValueParts(before.plain, EN);
    numbersIn(input).forEach((n) => findLookalike(n, numbersIn(before.plain)));
    speechText(`${input} = ${before.plain}`, words, EN);
    expect(plainOf(input)).toEqual(before);
  });
});
