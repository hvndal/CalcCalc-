import { exactWidth, fitChars, fitExactSize } from '../fitExact';

describe('fitExactSize', () => {
  it('keeps the full size when the answer is short', () => {
    expect(fitExactSize({ type: 'integer', text: '7,006,652' }, 40, 320)).toBe(40);
    expect(fitExactSize({ type: 'fraction', negative: false, num: '1', den: '2' }, 40, 320)).toBe(40);
  });

  it('shrinks a long whole number until every digit fits', () => {
    const text = '12,193,209,765,585'; // 18 glyphs
    const size = fitExactSize({ type: 'integer', text }, 40, 320);
    expect(size).toBeLessThan(40);
    expect(text.length * 0.6 * size).toBeLessThanOrEqual(320);
    // and it is the largest size that fits, not just any small one
    expect(text.length * 0.6 * (size + 1)).toBeGreaterThan(320);
  });

  it('never goes below the smallest readable size', () => {
    expect(fitExactSize({ type: 'integer', text: '9'.repeat(200) }, 40, 320)).toBe(16);
    expect(fitExactSize({ type: 'integer', text: '9'.repeat(200) }, 40, 320, 20)).toBe(20);
  });

  it('sizes a fraction by its longer line', () => {
    const wide = { type: 'fraction', negative: false, num: '1', den: '123456789012345678901234567890' } as const;
    const size = fitExactSize(wide, 40, 320);
    const w = exactWidth(wide);
    expect(w.ems * size + w.fixed).toBeLessThanOrEqual(320);
    expect(size).toBeLessThan(40);
  });

  it('counts the whole part and the sign of a mixed number', () => {
    const plain = exactWidth({ type: 'mixed', negative: false, whole: '1', num: '7', den: '12' });
    const signed = exactWidth({ type: 'mixed', negative: true, whole: '1', num: '7', den: '12' });
    expect(signed.ems).toBeCloseTo(plain.ems + 0.6);
  });
});

describe('fitChars', () => {
  it('fits a run of glyphs and respects both ends', () => {
    expect(fitChars(5, 36, 300)).toBe(36);
    expect(fitChars(18, 36, 216)).toBe(20);
    expect(fitChars(100, 36, 216)).toBe(16);
    expect(fitChars(0, 36, 216)).toBe(36);
  });
});
