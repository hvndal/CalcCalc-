import en from '../../../i18n/locales/en.json';
import { availableModules } from '../../registry';
import { findTask, numberHelpScore, search, TASKS } from '../../tasks';
import { ART_KINDS } from '../../../design/illustrations/tiles';
import type { Profile } from '../../../features/profile';
import { highlight } from '../highlight';
import { homeGroups } from '../order';
import { addRecent, RECENT_MAX, sanitizeRecents } from '../recents';

const t = (key: string): string => {
  const v = key.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), en);
  return typeof v === 'string' ? v : key;
};
const nobody: Profile = { who: null, level: null, purposes: [] };
const college: Profile = { who: 'me', level: 'college', purposes: ['college'] };
const flat = (g: ReturnType<typeof homeGroups>) => g.flatMap((x) => x.modules);

describe('home tile order', () => {
  const mods = availableModules();
  it('is the designed order with no answers', () => {
    expect(homeGroups(nobody, 'everyday', null, mods)).toEqual([
      { group: 'everyday', modules: ['calculator', 'cooking', 'build', 'money', 'loans', 'dates', 'health', 'school'] },
      { group: 'study', modules: ['grades', 'discrete', 'lab'] },
    ]);
  });
  it('follows the course order of each set of answers in the study space', () => {
    const answers: [string, Profile, string[], string[]][] = [
      ['school', { who: 'me', level: 'high', purposes: ['homework'] }, ['grades', 'discrete', 'lab'], ['school', 'calculator']],
      ['homeschool', { who: 'child', level: 'primary', purposes: ['teaching'] }, ['grades', 'discrete', 'lab'], ['school', 'calculator']],
      ['college', college, ['discrete', 'lab', 'grades'], ['school', 'calculator']],
      ['no answers', nobody, ['grades', 'discrete', 'lab'], ['school', 'calculator']],
    ];
    for (const [name, p, study, lead] of answers) {
      const [first, second] = homeGroups(p, 'study', null, mods);
      expect([name, first.modules]).toEqual([name, study]);
      expect([name, second.modules.slice(0, 2)]).toEqual([name, lead]);
    }
  });
  it('never hides or repeats a tool, whatever the answers or the choice', () => {
    for (const p of [nobody, college]) for (const space of ['everyday', 'study'] as const) for (const lead of [null, 'kitchen', 'build'] as const) {
      const ids = flat(homeGroups(p, space, lead, mods));
      expect([...ids].sort()).toEqual(mods.map((m) => m.id).sort());
    }
  });
  it('study space leads with study; college answers lead with logic; kitchen and build lead with their tool', () => {
    expect(homeGroups(college, 'study', null, mods)[0]).toEqual({ group: 'study', modules: ['discrete', 'lab', 'grades'] });
    expect(flat(homeGroups(college, 'study', 'kitchen', mods))[0]).toBe('cooking');
    expect(flat(homeGroups(nobody, 'everyday', 'build', mods))[0]).toBe('build');
  });
});

describe('search highlight', () => {
  const hit = (title: string, q: string) => highlight(title, q).filter((s) => s.hit).map((s) => s.text);
  it('marks word starts and keeps the title whole', () => {
    expect(hit('second derivative', 'deriv')).toEqual(['deriv']);
    expect(highlight('second derivative', 'deriv').map((s) => s.text).join('')).toBe('second derivative');
    expect(hit('split a bill', 'bill split')).toEqual(['split', 'bill']);
  });
  it('keeps accents and case', () => {
    expect(hit('Dérivée seconde', 'derivee')).toEqual(['Dérivée']);
    expect(hit('De\u0301rive\u0301e', 'derive')).toEqual(['De\u0301rive\u0301']);
  });
  it('marks nothing for a keyword-only match or a short middle match', () => {
    expect(hit('slope of a curve', 'deriv')).toEqual([]);
    expect(hit('derivative', 'iv')).toEqual([]);
  });
});

describe('recent searches', () => {
  it('keeps the newest first, without repeats, and short', () => {
    let list: string[] = [];
    for (const id of ['t:a', 'm:b', 't:a', 'help', 't:c', 't:d']) list = addRecent(list, id);
    expect(list).toEqual(['t:d', 't:c', 'help', 't:a']);
    expect(list).toHaveLength(RECENT_MAX);
  });
  it('drops anything odd that was saved', () => {
    expect(sanitizeRecents(['t:split-bill', 3, 'nonsense', 't:split-bill', null])).toEqual(['t:split-bill']);
    expect(sanitizeRecents('t:a')).toEqual([]);
  });
});

describe('search in English', () => {
  const chips = Object.values(en.search.tryChips);
  it('every "try" chip finds something', () => {
    for (const chip of chips) expect([chip, search(chip, t).length > 0]).toEqual([chip, true]);
  });
  it('"deriv" finds the derivative first, a plain-words task, and lab as a tool', () => {
    const hits = search('deriv', t);
    expect(hits[0]).toMatchObject({ kind: 'task', task: { id: 'fn-derivative' } });
    expect(hits.some((h) => h.kind === 'task' && h.task.id === 'slope-of-curve')).toBe(true);
    expect(hits.some((h) => h.kind === 'module' && h.module.id === 'lab')).toBe(true);
  });
  it('dyscalculia and number help find number help; other words and an empty query do not', () => {
    for (const q of ['dyscalculia', 'number help', 'Dyscalc', 'place value', 'read aloud']) expect([q, numberHelpScore(q, t) > 0]).toEqual([q, true]);
    for (const q of ['', 'mortgage', 'gcd']) expect([q, numberHelpScore(q, t)]).toEqual([q, 0]);
  });
  it('every task has a title, its breadcrumb words and its drawing', () => {
    for (const { id } of TASKS) {
      const task = findTask(id);
      if (!task) continue;
      expect([id, t(task.titleKey)]).not.toEqual([id, task.titleKey]);
      for (const k of task.path ?? []) expect([id, t(k)]).not.toEqual([id, k]);
      if (task.art) expect(ART_KINDS).toContain(task.art);
    }
  });
});
