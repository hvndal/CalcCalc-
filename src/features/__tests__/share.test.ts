import { canShare, shareFileName, shareText, type ShareCard } from '../share';

const brand = { name: 'calcCalc', tagline: 'fractions stay fractions.' };
const bill: ShareCard = {
  tool: 'money',
  title: 'split a bill',
  lines: [
    { label: 'tip', value: '15.55' },
    { label: 'total', value: '101.95' },
    { label: 'each person', value: '33.98', big: true },
  ],
};

describe('shareText', () => {
  it('lists every line, marks the answer and ends with the watermark', () => {
    expect(shareText(bill, brand)).toBe(
      ['split a bill', 'tip: 15.55', 'total: 101.95', '= each person: 33.98', '', 'calcCalc · fractions stay fractions.'].join('\n'),
    );
  });

  it('always carries the watermark, even for a single bare line', () => {
    const text = shareText({ tool: 'calculator', title: 'calculator', lines: [{ value: '1/2' }] }, brand);
    expect(text.split('\n').pop()).toBe('calcCalc · fractions stay fractions.');
    expect(text).toContain('1/2');
  });

  it('keeps the values exactly as given (no reformatting of digits or separators)', () => {
    const text = shareText({ tool: 'calculator', title: 'x', lines: [{ value: '1/3 + 1/6' }, { value: '1 234,50', big: true }] }, brand);
    expect(text).toContain('1/3 + 1/6');
    expect(text).toContain('= 1 234,50');
  });

  it('carries the note that belongs with the answer', () => {
    const text = shareText({ ...bill, note: '2 people pay 33.98' }, brand);
    expect(text.split('\n')).toEqual(['split a bill', 'tip: 15.55', 'total: 101.95', '= each person: 33.98', '2 people pay 33.98', '', 'calcCalc · fractions stay fractions.']);
  });

  it('skips empty lines', () => {
    const text = shareText({ tool: 'money', title: 'x', lines: [{ label: 'a', value: ' ' }, { label: 'b', value: '2' }] }, brand);
    expect(text).not.toContain('a:');
    expect(text).toContain('b: 2');
  });
});

describe('canShare', () => {
  it('needs at least one value', () => {
    expect(canShare(null)).toBe(false);
    expect(canShare({ tool: 'money', title: 'x', lines: [] })).toBe(false);
    expect(canShare({ tool: 'money', title: 'x', lines: [{ value: '' }] })).toBe(false);
    expect(canShare(bill)).toBe(true);
  });
});

describe('shareFileName', () => {
  it('is ascii and names the tool', () => {
    expect(shareFileName(bill)).toBe('calccalc-money');
    expect(shareFileName({ ...bill, tool: 'Calc 101!' })).toBe('calccalc-calc-101');
    expect(shareFileName({ ...bill, tool: '' })).toBe('calccalc-result');
  });
});
