/**
 * The task index: the second way into the app. The registry lists tools and courses ("Cooking",
 * "Discrete"); this lists things people want to do ("double a recipe", "check an argument").
 * Choosing a task opens its module with an example already filled in.
 *
 * Pure data and pure search (no React, no router), like the registry. A task whose module is not
 * available yet is hidden, so nothing here can promise a screen that does not exist.
 */
import { MODULES, type ModuleDef, type ModuleId } from './registry';
import type { MoneyTarget } from './pending';

export interface TaskDef {
  id: string;
  module: ModuleId;
  /** i18n key of the plain-words title, e.g. "double or halve a recipe". */
  titleKey: string;
  /** i18n key of a comma-separated list of extra search words in the user's language. */
  keywordsKey: string;
  /** i18n key of the example that is filled in when the task is chosen. '' = the task opens with `params` instead. */
  exampleKey: string;
  /** i18n keys of the places below the tool this task lives in, for the breadcrumb ("lab › functions › partials"). */
  path?: readonly string[];
  /** Route params that open the right section of the tool (Lab reads `section`, `mode`, `order`). */
  params?: Readonly<Record<string, string>>;
  /** The drawing for this task when it is not the tool's own. */
  art?: string;
  /**
   * Search words that are matched in every language: course names and terms people type in
   * English or Latin whatever their UI language (modus ponens, gcd, AP calculus).
   */
  terms: readonly string[];
  /** The task's example is the free one of a paid tool, so it works without Pro. */
  freeExample?: boolean;
  /** The task is a Pro part of a free module (an amortization table, rent versus buy); see PRO_FEATURES in registry.ts. */
  pro?: boolean;
}

const task = (
  id: string,
  module: ModuleId,
  exampleKey: string,
  terms: readonly string[] = [],
  freeExample = false,
  pro = false,
): TaskDef => ({
  id,
  module,
  titleKey: `tasks.${id}.title`,
  keywordsKey: `tasks.${id}.keywords`,
  exampleKey,
  terms,
  ...(freeExample ? { freeExample } : {}),
  ...(pro ? { pro } : {}),
});

/** Money tasks whose tool is a Money mode, not one of the module's three examples: the mode and percentage kind to open. */
export const MONEY_TARGET: Readonly<Record<string, MoneyTarget>> = {
  'percent-of': { mode: 'percent', pct: 'of' },
  'what-percent': { mode: 'percent', pct: 'what' },
  'percent-change': { mode: 'percent', pct: 'change' },
  'add-percent': { mode: 'percent', pct: 'adjust' },
  'two-discounts': { mode: 'save' },
};

/** Where a task lives inside its tool, for tasks that are not the tool's front page. */
const PATHS: Readonly<Record<string, readonly string[]>> = {
  'split-bill': ['money.split'],
  'tip-amount': ['money.split'],
  'sale-price': ['money.discount'],
  'how-much-saved': ['money.discount'],
  'percent-of': ['money.percent'],
  'what-percent': ['money.percent'],
  'percent-change': ['money.percent'],
  'add-percent': ['money.percent'],
  'two-discounts': ['money.save.pill'],
  'polynomial-derivative': ['lab.calculus'],
  'prime-factors': ['lab.primes'],
  'digits-of-pi': ['lab.digits'],
};

/** A task that is one section (and mode) of Lab. */
const labTask = (id: string, art: string, path: readonly string[], params: Record<string, string>, terms: readonly string[]): TaskDef => ({
  ...task(id, 'lab', '', terms),
  art,
  path,
  params,
});

export const TASKS: readonly TaskDef[] = [
  // calculator
  task('exact-sum', 'calculator', 'modules.calculator.ex1'),
  task('fraction-to-decimal', 'calculator', 'modules.calculator.ex3', ['repeating decimal', 'recurring']),
  task('order-of-operations', 'calculator', 'modules.calculator.ex2', ['pemdas', 'bodmas', 'bidmas', 'precedence']),
  // cooking
  task('scale-recipe', 'cooking', 'modules.cooking.ex1'),
  task('cups-to-grams', 'cooking', 'modules.cooking.ex2'),
  // build
  task('add-lengths', 'build', 'modules.build.ex1', ['feet inches', 'tape measure']),
  // money
  task('split-bill', 'money', 'modules.money.ex1'),
  task('sale-price', 'money', 'modules.money.ex3'),
  task('tip-amount', 'money', 'modules.money.ex1', ['tip calculator', 'gratuity']),
  // percentages and savings live in money; their examples are their own (not one of the three "?" examples)
  task('percent-of', 'money', 'tasks.percent-of.example', ['percentage calculator', 'percent']),
  task('what-percent', 'money', 'tasks.what-percent.example', ['percentage calculator', 'percent']),
  task('percent-change', 'money', 'tasks.percent-change.example', ['percentage change', 'increase', 'decrease']),
  task('add-percent', 'money', 'tasks.add-percent.example', ['markup', 'vat', 'gst', 'tax', 'subtract percent']),
  task('how-much-saved', 'money', 'modules.money.ex3', ['savings calculator', 'discount calculator', 'percent off']),
  task('two-discounts', 'money', 'tasks.two-discounts.example', ['stacked discount', 'extra off', 'coupon']),
  // loans (the plain payment is free; the full table, extra payments and rent versus buy are Pro)
  task('loan-payment', 'loans', 'modules.loans.ex1', ['loan calculator', 'car loan', 'personal loan', 'student loan', 'apr', 'interest', 'monthly payment']),
  task('mortgage-payment', 'loans', 'modules.loans.ex2', ['mortgage calculator', 'house payment', 'down payment', 'pmi', 'escrow', 'property tax', 'home loan']),
  task('loan-amortization', 'loans', 'modules.loans.ex1', ['amortization schedule', 'payment table', 'interest total', 'payoff date'], false, true),
  task('extra-payment', 'loans', 'modules.loans.ex1', ['pay off early', 'extra payment', 'biweekly', 'bi-weekly', 'interest saved'], false, true),
  task('rent-vs-buy', 'loans', 'modules.loans.ex3', ['rent or buy', 'buy or rent', 'break even', 'renting vs buying', 'should i buy a house'], true, true),
  // dates
  task('days-between', 'dates', 'modules.dates.ex1', ['date calculator', 'days until', 'how many days', 'countdown', 'weeks between']),
  task('date-add', 'dates', 'modules.dates.ex1', ['add days', 'subtract days', 'days from now', 'weeks from', 'months from', 'due date', 'deadline']),
  task('weekday-of', 'dates', 'modules.dates.ex1', ['day of the week', 'what day was', 'weekday']),
  task('age-on-date', 'dates', 'modules.dates.ex2', ['age calculator', 'how old', 'birthday', 'years old']),
  task('hours-between', 'dates', 'modules.dates.ex3', ['time calculator', 'time between', 'hours worked', 'timesheet', 'overnight', 'shift']),
  // health (BMI only)
  task('bmi-metric', 'health', 'modules.health.ex1', ['bmi calculator', 'body mass index', 'kg', 'cm']),
  task('bmi-imperial', 'health', 'modules.health.ex2', ['bmi calculator', 'body mass index', 'pounds', 'feet', 'inches', 'lb']),
  // grades
  task('gpa-calculator', 'grades', 'modules.grades.ex1', ['gpa calculator', 'grade point average', 'semester gpa', 'credits', 'letter grade']),
  task('weighted-gpa', 'grades', 'modules.grades.ex2', ['honors', 'ap', 'ib', 'weighted gpa', '5.0 scale']),
  task('cumulative-gpa', 'grades', 'modules.grades.ex3', ['cumulative gpa', 'overall gpa', 'prior gpa', 'transcript']),
  // school
  task('fraction-steps', 'school', 'modules.school.ex1', ['common denominator', 'lcd']),
  // fractions & ratios
  task('simplify-fraction', 'fractions', 'modules.fractions.ex1', ['lowest terms', 'reduce']),
  task('simplify-ratio', 'fractions', 'modules.fractions.ex2'),
  task('scale-ratio', 'fractions', 'modules.fractions.ex3', ['proportion']),
  // lab
  labTask('fn-derivative', 'functions', ['lab.functions'], { section: 'functions', mode: 'derivative' }, ['derivative', 'differentiate', 'differentiation', 'chain rule', 'product rule']),
  { ...task('polynomial-derivative', 'lab', 'modules.lab.ex1'), art: 'calc101' },
  { ...task('prime-factors', 'lab', 'modules.lab.ex2', ['factorization', 'factorisation']), art: 'primes' },
  { ...task('digits-of-pi', 'lab', 'modules.lab.ex3'), art: 'digits' },
  labTask('fn-second-derivative', 'functions', ['lab.functions', 'lab.derivative'], { section: 'functions', mode: 'derivative', order: '2' }, ['second derivative', 'third derivative', 'concavity']),
  labTask('fn-partials', 'functions', ['lab.functions', 'lab.f.partial'], { section: 'functions', mode: 'partial' }, ['partial derivative', 'gradient', 'multivariable']),
  labTask('slope-of-curve', 'calc101', ['lab.calculus'], { section: 'calculus', mode: 'tangent' }, ['derivative', 'tangent', 'slope']),
  labTask('fn-integral', 'functions', ['lab.functions', 'lab.integral'], { section: 'functions', mode: 'integral' }, ['integral', 'integration', 'antiderivative']),
  labTask('fn-limit', 'functions', ['lab.functions', 'lab.f.limit'], { section: 'functions', mode: 'limit' }, ['limit', 'approaches']),
  labTask('gcd-lcm', 'numbers', ['lab.numbers'], { section: 'numbers' }, ['gcd', 'lcm', 'greatest common divisor', 'least common multiple', 'hcf']),
  // discrete (Phase 2)
  task('check-argument', 'discrete', 'modules.discrete.ex1', [
    'modus ponens', 'modus tollens', 'syllogism', 'valid argument', 'proof', 'inference',
  ], true),
  task('truth-table', 'discrete', 'modules.discrete.ex2', ['tautology', 'contradiction', 'logic']),
  // calculus (Phase 2)
  task('derivative', 'calc101', 'modules.calc101.ex1', [
    'calc 1', 'calculus 1', 'calc i', 'ap calculus ab', 'differentiation', 'chain rule', 'tangent', 'slope', 'limit',
  ]),
  task('integral', 'calc102', 'modules.calc102.ex1', [
    'calc 2', 'calculus 2', 'calc ii', 'ap calculus bc', 'integration', 'antiderivative', 'series', 'area under',
  ]),
  task('partial-derivative', 'calc103', 'modules.calc103.ex1', [
    'calc 3', 'calculus 3', 'calc iii', 'multivariable', 'gradient', 'dot product', 'cross product',
  ]),
];

/** The same list with each task's breadcrumb filled in. */
const withPath = (t: TaskDef): TaskDef => (t.path || !PATHS[t.id] ? t : { ...t, path: PATHS[t.id] });

/** Tasks whose module exists today, in list order. */
export function availableTasks(): TaskDef[] {
  const open = new Set(MODULES.filter((m) => m.available).map((m) => m.id));
  return TASKS.filter((t) => open.has(t.module));
}

/** A task by id, with its breadcrumb; undefined for an unknown id or a tool that is not built. */
export function findTask(id: string): TaskDef | undefined {
  const found = availableTasks().find((t) => t.id === id);
  return found && withPath(found);
}

/**
 * Whether choosing this task lands on something that works: a free tool, Pro, or a paid tool's (or a paid task's) free example.
 * A task marked `pro` inside a free module (rent versus buy) is locked like a paid tool.
 */
export function canOpenTask(t: TaskDef, isPro: boolean): boolean {
  if (isPro || t.freeExample) return true;
  return !(MODULES.find((m) => m.id === t.module)?.pro || t.pro);
}

/** Available tasks that work for this person. The calm Home is built only from these: it never leads to a locked screen. */
export function openTasks(isPro: boolean): TaskDef[] {
  return availableTasks().filter((t) => canOpenTask(t, isPro));
}

// ---------------------------------------------------------------------------------------------
// search

export type SearchHit =
  | { kind: 'task'; task: TaskDef; module: ModuleDef; title: string; score: number }
  | { kind: 'module'; module: ModuleDef; title: string; score: number };

/** Lower-case, accents removed, punctuation to spaces. "Dérivée" matches "derivee". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}%]+/gu, ' ')
    .trim();
}

/**
 * Scores one entry against the query words. Every word must be found somewhere (title first,
 * then keywords). 0 = no match. Title hits outrank keyword hits; a word start outranks a middle.
 */
export function scoreEntry(queryWords: readonly string[], title: string, keywords: readonly string[]): number {
  const nt = normalize(title);
  const nk = keywords.map(normalize).filter(Boolean);
  let score = 0;
  for (const w of queryWords) {
    let best = 0;
    if (nt === w) best = 10;
    else if (nt.startsWith(w)) best = 8;
    else if (nt.split(' ').some((x) => x.startsWith(w))) best = 6;
    else if (w.length >= 3 && nt.includes(w)) best = 3;
    if (best < 6) {
      for (const k of nk) {
        if (k === w) best = Math.max(best, 5);
        else if (k.startsWith(w) || k.split(' ').some((x) => x.startsWith(w))) best = Math.max(best, 4);
        else if (w.length >= 3 && k.includes(w)) best = Math.max(best, 2);
      }
    }
    if (best === 0) return 0;
    score += best;
  }
  return score;
}

const splitKeywords = (list: string) => list.split(',').map((s) => s.trim()).filter(Boolean);

/**
 * Tasks first, then tools and courses, best match first. `t` is the app's translate function;
 * a missing keyword string (it returns the key itself) is treated as empty.
 * An empty query returns every available task in list order, then every available module.
 */
export function search(query: string, t: (key: string) => string): SearchHit[] {
  const words = normalize(query).split(' ').filter(Boolean);
  const tr = (key: string) => {
    const v = t(key);
    return v === key ? '' : v;
  };
  const byId = new Map(MODULES.map((m) => [m.id, m] as const));
  const hits: SearchHit[] = [];

  for (const task of availableTasks()) {
    const module = byId.get(task.module)!;
    const title = tr(task.titleKey);
    const keywords = [...splitKeywords(tr(task.keywordsKey)), ...task.terms, tr(module.titleKey)];
    const score = words.length ? scoreEntry(words, title, keywords) : 1;
    if (score > 0) hits.push({ kind: 'task', task: withPath(task), module, title, score });
  }
  for (const module of MODULES) {
    if (!module.available) continue;
    const title = tr(module.titleKey);
    const keywords = [...splitKeywords(tr(`modules.${module.id}.keywords`)), tr(module.blurbKey)];
    const score = words.length ? scoreEntry(words, title, keywords) : 1;
    if (score > 0) hits.push({ kind: 'module', module, title, score });
  }
  // stable sort: score, then tasks before modules, then original order
  return hits
    .map((h, i) => ({ h, i }))
    .sort((a, b) => b.h.score - a.h.score || (a.h.kind === b.h.kind ? a.i - b.i : a.h.kind === 'task' ? -1 : 1))
    .map((x) => x.h);
}

/** The "try" chips in Search, and the task each one stands for. */
const TRY_CHIPS = [
  ['split', 'split-bill'], ['derivative', 'fn-derivative'], ['gcd', 'gcd-lcm'],
  ['cups', 'cups-to-grams'], ['mortgage', 'mortgage-payment'], ['days', 'days-between'],
] as const;

/**
 * The words on those chips. A chip's own word is used when this language has it (`own`) and it finds something;
 * otherwise the chip carries its task's title, so that no chip is in the wrong language or leads to nothing.
 */
export function tryChips(t: (key: string) => string, own: (key: string) => boolean): { id: string; word: string }[] {
  return TRY_CHIPS.flatMap(([id, taskId]) => {
    const key = `search.tryChips.${id}`;
    const word = own(key) ? t(key) : '';
    if (word && search(word, t).length) return [{ id, word }];
    const task = findTask(taskId);
    return task ? [{ id, word: t(task.titleKey) }] : [];
  });
}

/** Words that find number help in every language. */
const HELP_TERMS = ['number help', 'dyscalculia', 'numeracy'] as const;

/**
 * Number help is not a tool or a task (it has its own screen, /help), so it is matched on its own.
 * Returns its score, 0 when the query is empty or does not ask for it.
 */
export function numberHelpScore(query: string, t: (key: string) => string): number {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return 0;
  const tr = (key: string) => {
    const v = t(key);
    return v === key ? '' : v;
  };
  return scoreEntry(words, tr('search.numberHelp.title'), [...splitKeywords(tr('search.numberHelp.keywords')), ...HELP_TERMS]);
}
