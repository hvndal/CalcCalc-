import { MODULES } from '../registry';
import { TASKS, availableTasks, normalize, scoreEntry, search } from '../tasks';

const STRINGS: Record<string, string> = {
  'tools.calculator.name': 'calculator',
  'tools.calculator.blurb': 'exact answers, shows its work',
  'tools.cooking.name': 'cooking',
  'tools.cooking.blurb': 'scale recipes, cups to grams',
  'tools.money.name': 'money',
  'tools.money.blurb': 'tip, split, discount',
  'tasks.scale-recipe.title': 'double or halve a recipe',
  'tasks.scale-recipe.keywords': 'servings, portions, bigger batch',
  'tasks.split-bill.title': 'split a bill and tip',
  'tasks.split-bill.keywords': 'restaurant, check, gratuity',
  'tasks.order-of-operations.title': 'see which part is worked out first',
  'tasks.order-of-operations.keywords': 'order of operations, brackets first',
  'modules.cooking.keywords': 'kitchen, baking',
};
const t = (k: string) => STRINGS[k] ?? k;

describe('task index', () => {
  it('every task points at a real module and has unique id', () => {
    const ids = new Set(MODULES.map((m) => m.id));
    for (const task of TASKS) expect(ids.has(task.module)).toBe(true);
    expect(new Set(TASKS.map((x) => x.id)).size).toBe(TASKS.length);
  });
  it('hides tasks whose module is not built yet', () => {
    const open = new Set(MODULES.filter((m) => m.available).map((m) => m.id));
    for (const task of availableTasks()) expect(open.has(task.module)).toBe(true);
    const planned = MODULES.filter((m) => !m.available).map((m) => m.id);
    for (const id of planned) expect(availableTasks().some((x) => x.module === id)).toBe(false);
  });
});

describe('search', () => {
  it('normalizes case, accents and punctuation', () => {
    expect(normalize('  Dérivée, 1re!')).toBe('derivee 1re');
  });
  it('requires every word and ranks title over keywords', () => {
    expect(scoreEntry(['split', 'bill'], 'split a bill and tip', [])).toBeGreaterThan(0);
    expect(scoreEntry(['split', 'pizza'], 'split a bill and tip', [])).toBe(0);
    expect(scoreEntry(['tip'], 'split a bill and tip', [])).toBeGreaterThan(scoreEntry(['tip'], 'x', ['tip']));
  });
  it('finds a task by plain words, by keyword, and by a term that is never translated', () => {
    expect(search('recipe', t)[0]).toMatchObject({ kind: 'task', task: { id: 'scale-recipe' } });
    expect(search('gratuity', t)[0]).toMatchObject({ kind: 'task', task: { id: 'split-bill' } });
    expect(search('pemdas', t)[0]).toMatchObject({ kind: 'task', task: { id: 'order-of-operations' } });
  });
  it('a tool typed by name comes first, followed by its tasks; tools also match their own keywords', () => {
    const hits = search('cooking', t);
    expect(hits[0]).toMatchObject({ kind: 'module', module: { id: 'cooking' } });
    expect(hits.slice(1).every((h) => h.kind === 'task' && h.module.id === 'cooking')).toBe(true);
    expect(hits.length).toBeGreaterThan(1);
    expect(search('baking', t).some((h) => h.kind === 'module' && h.module.id === 'cooking')).toBe(true);
  });
  it('returns nothing for a task that is planned but not built', () => {
    const discreteOpen = MODULES.find((m) => m.id === 'discrete')!.available;
    if (!discreteOpen) expect(search('modus ponens', t)).toEqual([]);
  });
  it('an empty query lists every available task, then every available module', () => {
    const hits = search('', t);
    expect(hits.filter((h) => h.kind === 'task')).toHaveLength(availableTasks().length);
    expect(hits.filter((h) => h.kind === 'module')).toHaveLength(MODULES.filter((m) => m.available).length);
    expect(hits[0].kind).toBe('task');
  });
});
