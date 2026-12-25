import i18next from 'i18next';
import { LOCALES } from '../../../i18n/locales';
import en from '../../../i18n/locales/en.json';
import { resolveNumberSyntax } from '../../../engine/numberSyntax';
import { calculate } from '../../../engine/parse';
import { formatValue } from '../../../engine/format';
import { search, tryChips } from '../../tasks';
import { fitKeyWord } from '../keyWords';
import { sayText } from '../sayText';

const locales = Object.keys(LOCALES);
const resources = Object.fromEntries(Object.entries(LOCALES).map(([code, translation]) => [code, { translation }]));
describe('a word on a key stays inside it', () => {
  it('is set full size when short, smaller when long, left out when it cannot fit', () => {
    expect(fitKeyWord('times', 60, 2)).toEqual({ size: 11 });
    expect(fitKeyWord('plus lub minus', 60, 2)?.size).toBeGreaterThanOrEqual(9);
    expect(fitKeyWord('Klammern', 40, 1)).toBeNull();
  });
});

describe('every Search "try" chip finds something', () => {
  it.each(locales)('%s', async (lang: string) => {
    const i18n = i18next.createInstance();
    await i18n.init({ resources, lng: lang, fallbackLng: 'en', interpolation: { escapeValue: false } });
    const t = (k: string) => i18n.t(k) as string;
    const chips = tryChips(t, (k) => i18n.getResource(lang, 'translation', k) !== undefined);
    expect(chips).toHaveLength(6);
    for (const chip of chips) expect([chip.word, search(chip.word, t).length > 0]).toEqual([chip.word, true]);
  });
});

describe('a decimal that is not the whole value is said as such', () => {
  const syntax = resolveNumberSyntax('en');
  const lookup = (key: string) => {
    const v = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en as unknown);
    return typeof v === 'string' ? v : undefined;
  };
  const said = (expr: string) => {
    const r = calculate(expr, { syntax });
    if (!r.ok) throw new Error(expr);
    const d = formatValue(r.value, syntax).decimal;
    return sayText({ text: d.lead + d.repeat + (d.ellipsis ? '…' : ''), decimal: d, exact: formatValue(r.value, syntax).plain }, 'en', syntax, lookup);
  };
  it('says repeating', () => {
    expect(said('2/3')).toContain('repeating');
    expect(said('5/12')).toContain('repeating');
  });
  it('says about for a rounded one', () => {
    expect(said('√2')).toContain('about');
  });
  it('never reads a tiny value as a row of zeros', () => {
    const tiny = calculate('0.1^20', { syntax });
    if (!tiny.ok) throw new Error('0.1^20');
    const form = formatValue(tiny.value, syntax);
    // the screen shows only zeros, so the voice reads the exact answer
    expect(form.decimal.lead).toMatch(/^0\.0+$/);
    expect(said('0.1^20')).toBe(sayText({ text: form.plain }, 'en', syntax, lookup));
    expect(said('0.1^20')).not.toMatch(/0\.0+/);
  });
});
