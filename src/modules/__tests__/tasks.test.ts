import { MODULES } from '../registry';
import { TASKS, availableTasks, normalize, scoreEntry, search, canOpenTask, openTasks } from '../tasks';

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
  it('finds the percentage task by GST as well as by VAT', () => {
    expect(search('gst', t)[0]).toMatchObject({ kind: 'task', task: { id: 'add-percent' } });
    expect(search('vat', t)[0]).toMatchObject({ kind: 'task', task: { id: 'add-percent' } });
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

describe('tasks a person can open', () => {
  const pro = new Set(MODULES.filter((m) => m.pro).map((m) => m.id));
  it('with Pro, every available task opens', () => {
    expect(openTasks(true)).toEqual(availableTasks());
  });
  it('without Pro, only free tools and the free example of a paid tool', () => {
    const open = openTasks(false);
    for (const task of open) expect(!pro.has(task.module) || task.freeExample === true).toBe(true);
    expect(open.map((x) => x.id)).toContain('check-argument'); // modus ponens is free to read
    expect(open.map((x) => x.id)).not.toContain('truth-table');
    expect(open.map((x) => x.id)).not.toContain('polynomial-derivative');
    expect(open.map((x) => x.id)).toContain('split-bill');
  });
  it('the free example of a paid tool is that tool\'s first example', () => {
    // (a Pro task inside a free tool, such as rent versus buy, has its own free example: its own slot)
    for (const task of TASKS.filter((x) => x.freeExample && !x.pro)) expect(task.exampleKey.endsWith('.ex1')).toBe(true);
  });
  it('canOpenTask agrees with openTasks', () => {
    for (const task of availableTasks()) expect(canOpenTask(task, false)).toBe(openTasks(false).includes(task));
  });
});

describe('loans, dates, BMI, grades and percentages', () => {
  const byId = (id: string) => TASKS.find((x) => x.id === id)!;
  const ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id);

  it('every new task points at the module that handles it', () => {
    const where: Record<string, string[]> = {
      money: ['tip-amount', 'percent-of', 'what-percent', 'percent-change', 'add-percent', 'how-much-saved', 'two-discounts'],
      loans: ['loan-payment', 'mortgage-payment', 'loan-amortization', 'extra-payment', 'rent-vs-buy'],
      dates: ['days-between', 'date-add', 'weekday-of', 'age-on-date', 'hours-between'],
      health: ['bmi-metric', 'bmi-imperial'],
      grades: ['gpa-calculator', 'weighted-gpa', 'cumulative-gpa'],
    };
    for (const [module, list] of Object.entries(where)) for (const id of list) expect([id, byId(id).module]).toEqual([id, module]);
  });
  it('a task that points at a "?" example uses one of the module\'s three', () => {
    for (const task of TASKS.filter((x) => ['loans', 'dates', 'health', 'grades'].includes(x.module))) {
      expect([task.id, task.exampleKey]).toEqual([task.id, `modules.${task.module}.ex${task.exampleKey.slice(-1)}`]);
      expect(['1', '2', '3']).toContain(task.exampleKey.slice(-1));
    }
  });
  it('the basic loan, mortgage, dates, BMI, grades and percentage tasks are free', () => {
    for (const id of ['loan-payment', 'mortgage-payment', 'days-between', 'date-add', 'weekday-of', 'age-on-date', 'hours-between', 'bmi-metric', 'bmi-imperial', 'gpa-calculator', 'weighted-gpa', 'cumulative-gpa', 'percent-of', 'what-percent', 'percent-change', 'add-percent', 'how-much-saved', 'two-discounts', 'tip-amount']) {
      expect([id, canOpenTask(byId(id), false)]).toEqual([id, true]);
    }
  });
  it('the amortization table and extra payments are Pro with no free example; rent versus buy is Pro with one', () => {
    for (const id of ['loan-amortization', 'extra-payment']) {
      expect(byId(id)).toMatchObject({ pro: true });
      expect(byId(id).freeExample).toBeUndefined();
      expect(canOpenTask(byId(id), false)).toBe(false);
      expect(canOpenTask(byId(id), true)).toBe(true);
    }
    expect(byId('rent-vs-buy')).toMatchObject({ pro: true, freeExample: true });
    expect(canOpenTask(byId('rent-vs-buy'), false)).toBe(true);
  });
  it('without Pro the calm list never leads to the Pro tasks of loans', () => {
    const free = ids(openTasks(false));
    expect(free).toContain('loan-payment');
    expect(free).not.toContain('loan-amortization');
    expect(free).not.toContain('extra-payment');
    const pro = ids(openTasks(true));
    expect(pro).toEqual(expect.arrayContaining(['loan-amortization', 'extra-payment', 'rent-vs-buy']));
  });
  it('people find them by the words they type', () => {
    const STR: Record<string, string> = {
      'tasks.loan-payment.title': 'what a loan payment is',
      'tasks.loan-payment.keywords': 'car, personal, monthly',
      'tasks.mortgage-payment.title': 'what a mortgage payment is',
      'tasks.mortgage-payment.keywords': 'house, home',
      'tasks.bmi-metric.title': 'work out BMI in kg and cm',
      'tasks.bmi-metric.keywords': 'weight, height',
      'tasks.gpa-calculator.title': 'work out a GPA',
      'tasks.gpa-calculator.keywords': 'grades, semester',
    };
    const tr = (k: string) => STR[k] ?? k;
    const first = (q: string) => { const h = search(q, tr)[0]; return h.kind === 'task' ? h.task.id : h.module.id; };
    expect(first('mortgage calculator')).toBe('mortgage-payment');
    expect(first('loan calculator')).toBe('loan-payment');
    expect(first('bmi calculator')).toBe('bmi-metric');
    expect(first('gpa calculator')).toBe('gpa-calculator');
  });
});
