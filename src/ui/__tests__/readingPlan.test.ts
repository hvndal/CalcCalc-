import { palette } from '../../design/tokens';
import { hasDigit, isBodyVariant, plainText, roomyPlan, splitParagraphs, tintFor, widenWords } from '../readingPlan';

describe('roomyPlan', () => {
  const base = { size: 15, line: 22 };
  it('changes nothing when off', () => {
    expect(roomyPlan({ ...base, roomy: false, text: 'hello' })).toEqual({ lineHeight: 22, letterSpacing: 0, wordGap: false, paragraphGap: 0 });
  });
  it('uses the WCAG 1.4.12 measures on plain words', () => {
    const p = roomyPlan({ ...base, roomy: true, text: 'cross out the same part' });
    expect(p.lineHeight).toBeGreaterThanOrEqual(15 * 1.5);
    expect(p.letterSpacing).toBeCloseTo(15 * 0.12, 1);
    expect(p.wordGap).toBe(true);
    expect(p.paragraphGap).toBe(30);
  });
  it('never lowers a line height that is already larger', () => {
    expect(roomyPlan({ size: 11, line: 30, roomy: true, text: 'x' }).lineHeight).toBe(30);
  });
  it('leaves letter and word spacing off any text with a digit, or marked as digits, or of unknown content', () => {
    for (const text of ['half of 12', 'a 7']) {
      const p = roomyPlan({ ...base, roomy: true, text });
      expect(p.letterSpacing).toBe(0);
      expect(p.wordGap).toBe(false);
      expect(p.lineHeight).toBe(23); // line spacing is still roomy
    }
    expect(roomyPlan({ ...base, roomy: true, text: 'words', digits: true }).letterSpacing).toBe(0);
    expect(roomyPlan({ ...base, roomy: true, text: null }).wordGap).toBe(false);
  });
});

describe('text helpers', () => {
  it('finds digits', () => {
    expect(hasDigit('abc')).toBe(false);
    expect(hasDigit('a1')).toBe(true);
  });
  it('knows body variants', () => {
    for (const v of ['body', 'bodyBold', 'small', 'micro']) expect(isBodyVariant(v)).toBe(true);
    for (const v of ['digits', 'digitsSmall', 'key', 'hero', 'h1']) expect(isBodyVariant(v)).toBe(false);
  });
  it('reads plain children only', () => {
    expect(plainText('a')).toBe('a');
    expect(plainText(['a', 2, 'b'])).toBe('a2b');
    expect(plainText(['a', { type: 'x' }])).toBeNull();
    expect(plainText(undefined)).toBeNull();
  });
  it('widens only the spaces and keeps every other character', () => {
    const w = widenWords('a b c');
    expect(w.replace(/\u2009/g, '')).toBe('a b c');
    expect(w.split('\u2009')).toHaveLength(3);
    expect(widenWords('abc')).toBe('abc');
  });
  it('splits paragraphs on blank lines', () => {
    expect(splitParagraphs('one\n\ntwo\n  \n three ')).toEqual(['one', 'two', 'three']);
    expect(splitParagraphs('one\ntwo')).toEqual(['one\ntwo']);
    expect(splitParagraphs('  ')).toEqual([]);
  });
});

describe('tintFor', () => {
  it('uses palette pastels, and none for none', () => {
    expect(tintFor('cream', 'paper')).toBe(palette.cream);
    expect(tintFor('blue', 'paper')).toBe(palette.sky);
    expect(tintFor('green', 'paper')).toBe(palette.mint);
    expect(tintFor('none', 'paper')).toBeNull();
  });
  it('draws nothing in the Night theme', () => {
    for (const t of ['cream', 'blue', 'green', 'none'] as const) expect(tintFor(t, 'carbon')).toBeNull();
  });
});
