import { calculate } from '../parse';
import type { CalcOptions, TraceEvent } from '../parse';
import { explain, STEP_RULES, STEP_OPS, MAX_EXPLAIN_STEPS } from '../explain';
import type { ExplainStep, StepRule } from '../explain';
import { formatValue } from '../format';
import { resolveNumberSyntax } from '../numberSyntax';
import type { Value } from '../value';
import * as engine from '../index';

const DE: CalcOptions = { syntax: resolveNumberSyntax('de') };
const FR: CalcOptions = { syntax: resolveNumberSyntax('fr') };
const RAD: CalcOptions = { angle: 'rad' };
const HI: CalcOptions = { syntax: resolveNumberSyntax('hi', undefined, { nativeDigits: true }) };

const same = (a: Value, b: Value): boolean => {
  if (a.kind === 'rat' && b.kind === 'rat') return a.r.eq(b.r);
  if (a.kind === 'surd' && b.kind === 'surd') return a.radicand === b.radicand && a.coef.eq(b.coef);
  if (a.kind === 'pi' && b.kind === 'pi') return a.coef.eq(b.coef);
  if (a.kind === 'approx' && b.kind === 'approx') return a.x === b.x;
  return false;
};
const show = (v: Value, o?: CalcOptions): string => formatValue(v, o?.syntax).plain;
const ok = (src: string, o?: CalcOptions) => {
  const r = explain(src, o);
  if (!r.ok) throw new Error(`${src}: ${r.code}`);
  return r;
};
/** "rule/op: operation = result" per step. */
const trail = (src: string, o?: CalcOptions): string[] => ok(src, o).steps.map((s) => `${s.rule}/${s.op}: ${s.operation} = ${s.result}`);
const lines = (src: string, o?: CalcOptions): string[] => { const s = ok(src, o).steps; return s.length ? [s[0].before, ...s.map((x) => x.after)] : []; };
const focus = (s: ExplainStep): string => s.before.slice(s.focus.start, s.focus.end);

// [input, options?]: precedence, associativity, unary minus, brackets, implicit multiplication, percent, functions,
// mixed numbers, constants, exact surds/π, locales.
const CORPUS: [string, CalcOptions?][] = [
  ['1 + 2 × 3'], ['2+3*4^2'], ['1+2*3-4/2'], ['2 × 3 + 4 × 5'], ['1 + 2 + 3 × 4'], ['2*3*4'], ['1+2+3+4'],
  ['10-4-3'], ['100/10/5'], ['100 ÷ 10 ÷ 5'], ['2-3+4'], ['8/2*4'], ['8 ÷ 2 × 4'], ['3 ÷ 4 : 2'], ['7 - 2 - 1 - 1'],
  ['2^3^2'], ['(2^3)^2'], ['2^-2'], ['2^-1^2'], ['(1/2)^-3'], ['0^0'], ['4^(1/2)'], ['2^3!'], ['2^2 + 3^2'],
  ['-2^2'], ['(-2)^2'], ['--3'], ['3--3'], ['2*-3'], ['+5 + 1'], ['-3!'], ['-(2-5)'], ['-(1+2)'], ['5 + -2 × 3'], ['-2 × 3 + 1'], ['-1/2 + 1'],
  ['(1+2)*3'], ['((1+2))*3'], ['(1 + 2 × 3) × 4'], ['2*(3+(4-1))^2'], ['((2+3)*(4-1))-(6/(1+1))'], ['(5)'], ['(1+2)*(3+4)'], ['3 ÷ (1/3 + 1/6)'], ['6 ÷ (2 ÷ 6)'],
  ['2(3+4)'], ['(1+1)(2+2)'], ['3sqrt(4)'], ['6/2(1+2)'], ['2pi(3)'], ['2π'], ['(2)3!'], ['2x3'], ['2 × 3 · 2'],
  ['50+10%'], ['200+10%-10%'], ['100+50%'], ['200-25%'], ['50%'], ['50%*50%'], ['50+10%*2'], ['50+(10%)'], ['10%+10%'], ['1000*5%'], ['5%%'], ['(50+10)%'],
  ['200 ÷ 50%'], ['50 + 5!%'], ['50 + -10%'], ['50 + +10%'], ['50 + (2+3)%'],
  ['sqrt(16)'], ['sqrt(9+16)+2^2'], ['√(9+16)'], ['√16 + 1'], ['2√2 × √2'], ['sqrt(2)^2'], ['sqrt(12)'], ['1/sqrt(2)'], ['sqrt(2)-sqrt(2)'], ['sqrt(2)*sqrt(3)'],
  ['sin(30)'], ['2sin(30) + cos(60)'], ['cos(45)^2'], ['tan(45)*2'], ['sin(31)'], ['sin(pi/6)', RAD], ['asin(1/2)'], ['ln(1) + log(1000)'], ['exp(0)*3'],
  ['abs(-5) + floor(7/2)'], ['round(2.567, 2)'], ['max(1, 2+3, 4)'], ['min(3, 1+1)*gcd(12, 18)'], ['lcm(4, 6) - mod(-7, 3)'], ['cbrt(27) + 5!'],
  ['7 mod 3 * 2'], ['-7 mod 3'], ['2*3 mod 4'],
  ['1/3 + 1/6'], ['1/2/3'], ['1/2 + 1/3 × 3/4'], ['2/4'], ['6/3 + 1'], ['3/4 × (1/2 + 1/4)'], ['1/2^2'],
  ['1 1/2 + 2 1/2'], ['2 3/4*2'], ['½+⅓'], ['2¾ - 1 ½'], ['(1 1/2)^2'], ['1.50 + 1,234'], ['.5+.25'], ['0.1 + 0.2'],
  ['pi-pi'], ['3pi/4'], ['-pi*2'], ['pi+1'], ['2e'], ['e^2'], ['0 × e + 1'], ['1e21*1e3'],
  ['1,5 + 2', DE], ['1,5 × 2 + 0,25', DE], ['1.234 + 1', DE], ['1,234 + 1', DE], ['max(1,5; 2) × 2', DE], ['round(2,567; 2) + 1', DE], ['3 ÷ (0,5 + 0,25)', DE],
  ['1 000,5 + 1', FR], ['१२ + ३ × ४', HI], ['(१/२ + १/४) × ८', HI],
];

const ERRORS: [string, CalcOptions?][] = [
  [''], ['   '], ['1/0'], ['1 ÷ (2 - 2)'], ['1+'], ['(1+2'], ['1+2)'], ['2 3'], ['foo(2)'], ['sqrt(-4)'], ['(-1)!'], ['2^99999'], ['1000!+1001!'],
  ['max()'], ['1 1/0'], ['asin(2)'], ['ln(0)'], ['5 mod 0'], ['1..2'], ['9'.repeat(10001)], ['('.repeat(300) + '1' + ')'.repeat(300)],
  ['10^10^10'], ['tan(90)'], ['2 $ 3'],
];

describe('explain agrees with calculate()', () => {
  test('the corpus is large enough', () => expect(CORPUS.length).toBeGreaterThanOrEqual(60));

  // rows are padded to [input, options]: with a shorter row jest would pass its `done` callback as the options
  test.each(CORPUS.map(([src, o]): [string, CalcOptions | undefined] => [src, o]))('%s', (src, o) => {
    const want = calculate(src, o);
    if (!want.ok) throw new Error(`corpus entry does not evaluate: ${src} (${want.code})`);
    const got = ok(src, o);
    expect(same(got.value, want.value)).toBe(true);
    expect(got.truncated).toBe(false);
    const { steps } = got;
    steps.forEach((s, i) => {
      // stable machine ids only
      expect(STEP_RULES).toContain(s.rule);
      expect(s.rule).not.toBe('left-to-right');
      expect(STEP_OPS).toContain(s.op);
      expect([undefined, 'left-to-right']).toContain(s.tie);
      // the lines chain and every step changes the line
      expect(s.after).toBe(i + 1 < steps.length ? steps[i + 1].before : show(got.value, o));
      expect(s.after).not.toBe(s.before);
      // the highlight is the operation (inside its brackets for a 'brackets' step)
      expect(s.focus.start).toBeGreaterThanOrEqual(0);
      expect(s.focus.end).toBeLessThanOrEqual(s.before.length);
      expect(focus(s)).toBe(s.rule === 'brackets' ? `${'('.repeat(s.focus.end - s.focus.start - s.operation.length >> 1)}${s.operation}${')'.repeat(s.focus.end - s.focus.start - s.operation.length >> 1)}` : s.operation);
      expect(s.result).toBe(show(s.value, o));
      expect(s.depth).toBeGreaterThanOrEqual(s.rule === 'brackets' ? 1 : 0);
    });
    // every line, typed back into the calculator, is worth the same (approximate values are rounded for display, so only exact runs)
    if (want.value.kind !== 'approx' && steps.every((s) => s.value.kind !== 'approx')) {
      for (const s of steps) {
        for (const line of [s.before, s.after]) {
          const r = calculate(line, o);
          expect(r.ok && same(r.value, want.value) ? 'same' : `${line} differs`).toBe('same');
        }
        const r = calculate(s.operation, o);
        expect(r.ok && same(r.value, s.value) ? 'same' : `${s.operation} differs`).toBe('same');
      }
    }
  });

  test('errors: same code (and position) as calculate()', () => {
    expect(ERRORS.length).toBeGreaterThanOrEqual(20);
    for (const [src, o] of ERRORS) {
      const want = calculate(src, o);
      expect(want.ok).toBe(false);
      expect(explain(src, o)).toEqual(want);
    }
  });

  test('the tracer does not change any result', () => {
    for (const [src, o] of [...CORPUS, ...ERRORS]) {
      const events: TraceEvent[] = [];
      expect(calculate(src, o, (e) => { events.push(e); })).toEqual(calculate(src, o));
    }
  });
});

describe('explain: steps', () => {
  test('1 + 2 × 3: multiply first, then add', () => {
    const r = ok('1 + 2 × 3');
    expect(r.steps).toHaveLength(2);
    expect(r.steps[0]).toMatchObject({ rule: 'times-divide', op: 'multiply', before: '1 + 2 × 3', focus: { start: 4, end: 9 }, operation: '2 × 3', result: '6', after: '1 + 6', depth: 0 });
    expect(r.steps[1]).toMatchObject({ rule: 'plus-minus', op: 'add', before: '1 + 6', focus: { start: 0, end: 5 }, operation: '1 + 6', result: '7', after: '7' });
    expect(r.steps[0].tie).toBeUndefined();
    expect(show(r.value)).toBe('7');
    expect(lines('1+2*3')).toEqual(['1 + 2 × 3', '1 + 6', '7']); // input is redrawn in one normal form
  });

  test('every step of a mixed expression has a rule from the union', () => {
    const rules: readonly StepRule[] = ['brackets', 'function', 'percent', 'power', 'unary', 'times-divide', 'plus-minus'];
    const r = ok('-(2 − 5) + 2(3 + 4)^2 ÷ 7 − sqrt(16) × 50% + 3!');
    expect(r.steps.length).toBeGreaterThan(8);
    for (const s of r.steps) expect(rules).toContain(s.rule);
    expect(new Set(r.steps.map((s) => s.rule))).toEqual(new Set(rules)); // this one line uses every rule
    expect(show(r.value)).toBe('21');
    expect(STEP_RULES).toEqual([...rules, 'left-to-right']);
  });

  test('school order, not evaluation order', () => {
    expect(trail('1 + 2 + 3 × 4')).toEqual(['times-divide/multiply: 3 × 4 = 12', 'plus-minus/add: 1 + 2 = 3', 'plus-minus/add: 3 + 12 = 15']);
    expect(trail('2 × 3 + (4 + 5)')).toEqual(['brackets/add: 4 + 5 = 9', 'times-divide/multiply: 2 × 3 = 6', 'plus-minus/add: 6 + 9 = 15']);
    expect(trail('2+3*4^2')).toEqual(['power/exponent: 4^2 = 16', 'times-divide/multiply: 3 × 16 = 48', 'plus-minus/add: 2 + 48 = 50']);
    expect(lines('(1 + 2) × 3 + ((4 + 5) × 2)')).toEqual(['(1 + 2) × 3 + ((4 + 5) × 2)', '3 × 3 + ((4 + 5) × 2)', '3 × 3 + (9 × 2)', '3 × 3 + 18', '9 + 18', '27']);
  });

  test('same rank goes left to right and says so with `tie`', () => {
    const sub = ok('10-4-3').steps;
    expect(sub.map((s) => `${s.operation} = ${s.result}`)).toEqual(['10 − 4 = 6', '6 − 3 = 3']);
    expect(sub.map((s) => [s.rule, s.tie])).toEqual([['plus-minus', 'left-to-right'], ['plus-minus', undefined]]);
    const div = ok('100 ÷ 10 ÷ 5').steps;
    expect(div.map((s) => `${s.operation} = ${s.result}`)).toEqual(['100 ÷ 10 = 10', '10 ÷ 5 = 2']);
    expect(div.map((s) => [s.rule, s.tie])).toEqual([['times-divide', 'left-to-right'], ['times-divide', undefined]]);
    expect(ok('8 ÷ 2 × 4').steps.map((s) => [s.op, s.tie, s.result])).toEqual([['divide', 'left-to-right', '4'], ['multiply', undefined, '16']]);
    expect(ok('2 × 3 + 4 × 5').steps.map((s) => s.tie)).toEqual(['left-to-right', undefined, undefined]);
    expect(ok('1 + 2 × 3').steps.map((s) => s.tie)).toEqual([undefined, undefined]); // different ranks: no tie
  });

  test('^ is right-associative and binds tighter than unary minus', () => {
    expect(trail('2^3^2')).toEqual(['power/exponent: 3^2 = 9', 'power/exponent: 2^9 = 512']);
    expect(ok('2^3^2').steps.map((s) => s.tie)).toEqual([undefined, undefined]); // right to left: not a left-to-right tie
    expect(lines('-2^2')).toEqual(['-2^2', '-4']);
    expect(trail('-2^2')).toEqual(['power/exponent: 2^2 = 4']);
    expect(lines('(-2)^2')).toEqual(['(-2)^2', '4']);
    expect(lines('2^-2')).toEqual(['2^(-2)', '1/4']);
    expect(lines('2^-1^2')).toEqual(['2^-1^2', '2^(-1)', '1/2']);
    expect(lines('-3!')).toEqual(['-3!', '-6']);
  });

  test('unary minus is a step only when it changes the line', () => {
    expect(ok('-5').steps).toEqual([]);
    expect(trail('--3')).toEqual(['unary/negate: -(-3) = 3']);
    expect(lines('-(2-5)')).toEqual(['-(2 − 5)', '-(-3)', '3']);
    expect(lines('-(1+2)')).toEqual(['-(1 + 2)', '-3']);
    expect(lines('3--3')).toEqual(['3 − (-3)', '6']);
    expect(lines('5 + -2 × 3')).toEqual(['5 + (-2) × 3', '5 + (-6)', '-1']);
    expect(lines('-2 × 3 + 1')).toEqual(['-2 × 3 + 1', '-6 + 1', '-5']);
  });

  test('brackets: the step that finishes a pair, with depth for the ones inside', () => {
    const r = ok('(1 + 2 × 3) × 4').steps;
    expect(r.map((s) => [s.rule, s.op, s.depth, focus(s), s.operation])).toEqual([
      ['times-divide', 'multiply', 1, '2 × 3', '2 × 3'],
      ['brackets', 'add', 1, '(1 + 6)', '1 + 6'],
      ['times-divide', 'multiply', 0, '7 × 4', '7 × 4'],
    ]);
    expect(lines('2*(3+(4-1))^2')).toEqual(['2 × (3 + (4 − 1))^2', '2 × (3 + 3)^2', '2 × 6^2', '2 × 36', '72']);
    expect(ok('2*(3+(4-1))^2').steps.map((s) => s.depth)).toEqual([2, 1, 0, 0]);
    expect(focus(ok('((1+2))*3').steps[0])).toBe('((1 + 2))');
    expect(ok('(5)').steps).toEqual([]);
    expect(ok('42').steps).toEqual([]);
  });

  test('a substituted value keeps the brackets it needs', () => {
    expect(lines('3 ÷ (1/3 + 1/6)')).toEqual(['3 ÷ (1/3 + 1/6)', '3 ÷ (1/2)', '6']);
    expect(lines('6 ÷ (2 ÷ 6)')).toEqual(['6 ÷ (2 ÷ 6)', '6 ÷ (1/3)', '18']);
    expect(lines('7 mod (3 ÷ 2)')).toEqual(['7 mod (3 ÷ 2)', '7 mod (3/2)', '1']);
    expect(lines('(1 − 3)^2')).toEqual(['(1 − 3)^2', '(-2)^2', '4']);
    expect(lines('(1/4 + 1/4)^2')).toEqual(['(1/4 + 1/4)^2', '(1/2)^2', '1/4']);
    expect(lines('sqrt(2)^2')).toEqual(['sqrt(2)^2', '√2^2', '2']);
    expect(lines('(1 + 2) × 3')).toEqual(['(1 + 2) × 3', '3 × 3', '9']); // and drops the ones it does not
  });

  test('implicit multiplication is written out', () => {
    expect(lines('2(3+4)')).toEqual(['2 × (3 + 4)', '2 × 7', '14']);
    expect(ok('2(3+4)').steps.map((s) => [s.rule, s.op])).toEqual([['brackets', 'add'], ['times-divide', 'implicit-multiply']]);
    expect(lines('6/2(1+2)')).toEqual(['6 ÷ 2 × (1 + 2)', '6 ÷ 2 × 3', '3 × 3', '9']);
    expect(lines('(1+1)(2+2)')).toEqual(['(1 + 1) × (2 + 2)', '2 × (2 + 2)', '2 × 4', '8']);
    expect(trail('3sqrt(4)')).toEqual(['function/function: sqrt(4) = 2', 'times-divide/implicit-multiply: 3 × 2 = 6']);
    expect(lines('2π')).toEqual(['2 × π', '2π']);
    expect(lines('(2)3!')).toEqual(['2 × 3!', '2 × 6', '12']);
  });

  test('percent exactly as the calculator does it', () => {
    expect(trail('50+10%')).toEqual(['plus-minus/percent: 50 + 10% = 55']);
    expect(lines('200+10%-10%')).toEqual(['200 + 10% − 10%', '220 − 10%', '198']);
    expect(trail('50%')).toEqual(['percent/percent: 50% = 1/2']);
    expect(lines('1000*5%')).toEqual(['1000 × 5%', '1000 × 1/20', '50']);
    expect(lines('200 ÷ 50%')).toEqual(['200 ÷ 50%', '200 ÷ (1/2)', '400']);
    expect(lines('50+10%*2')).toEqual(['50 + 10% × 2', '50 + 1/10 × 2', '50 + 1/5', '251/5']);
    expect(lines('50+(10%)')).toEqual(['50 + (10%)', '50 + 1/10', '501/10']); // brackets switch the "of the left side" reading off
    expect(lines('10%+10%')).toEqual(['10% + 10%', '1/10 + 10%', '11/100']);
    expect(lines('5%%')).toEqual(['5%%', '(1/20)%', '1/2000']);
    expect(lines('(50+10)%')).toEqual(['(50 + 10)%', '60%', '3/5']);
    expect(lines('50 + 5!%')).toEqual(['50 + 5!%', '50 + 120%', '110']);
    expect(lines('50 + -10%')).toEqual(['50 + -10%', '50 + (-1/10)', '499/10']);
  });

  test('functions are single steps', () => {
    expect(trail('sqrt(16)')).toEqual(['function/function: sqrt(16) = 4']);
    expect(trail('sin(30)')).toEqual(['function/function: sin(30) = 1/2']);
    expect(lines('sqrt(9+16)+2^2')).toEqual(['sqrt(9 + 16) + 2^2', 'sqrt(25) + 2^2', '5 + 2^2', '5 + 4', '9']);
    expect(ok('sqrt(9+16)+2^2').steps.map((s) => [s.rule, s.depth])).toEqual([['plus-minus', 1], ['function', 0], ['power', 0], ['plus-minus', 0]]);
    expect(lines('max(1, 2+3, 4)')).toEqual(['max(1, 2 + 3, 4)', 'max(1, 5, 4)', '5']);
    expect(lines('√(9+16)')).toEqual(['√(9 + 16)', '√25', '5']);
    expect(trail('5! + 1')).toEqual(['function/function: 5! = 120', 'plus-minus/add: 120 + 1 = 121']);
    expect(trail('7 mod 3 * 2')).toEqual(['times-divide/function: 7 mod 3 = 1', 'times-divide/multiply: 1 × 2 = 2']);
    expect(lines('2√2 × √2')).toEqual(['2 × √2 × √2', '2√2 × √2', '4']); // √2 stays √2: not a step
    expect(lines('sin(pi/6)', RAD)).toEqual(['sin(π ÷ 6)', 'sin(π/6)', '1/2']);
  });

  test('exact stays exact; a typed fraction is a number, a division is a step', () => {
    expect(trail('1/3 + 1/6')).toEqual(['plus-minus/add: 1/3 + 1/6 = 1/2']);
    expect(lines('1/2 + 1/3 × 1/4')).toEqual(['1/2 + 1/3 × 1 ÷ 4', '1/2 + 1/3 ÷ 4', '1/2 + 1/12', '7/12']); // × and / are one rank, left to right: (1/3 × 1) ÷ 4
    expect(ok('3/4').steps).toEqual([]);
    expect(trail('6/3 + 1')).toEqual(['times-divide/divide: 6 ÷ 3 = 2', 'plus-minus/add: 2 + 1 = 3']);
    expect(trail('1 ÷ 3')).toEqual(['times-divide/divide: 1 ÷ 3 = 1/3']);
    expect(lines('1/2/3')).toEqual(['1/2 ÷ 3', '1/6']);
    expect(lines('0.1 + 0.2')).toEqual(['0.1 + 0.2', '3/10']);
    expect(lines('sqrt(12)')).toEqual(['sqrt(12)', '2√3']);
    expect(ok('1/3 + 1/6').steps[0].value).toMatchObject({ kind: 'rat' });
  });

  test('mixed numbers and number literals are redrawn canonically', () => {
    expect(lines('1 1/2 + 2 1/2')).toEqual(['1 1/2 + 2 1/2', '4']);
    expect(lines('2¾ - 1 ½')).toEqual(['2 3/4 − 1 1/2', '5/4']);
    expect(lines('(1 1/2)^2')).toEqual(['(1 1/2)^2', '9/4']);
    expect(lines('1.50 + 1,234')).toEqual(['1.5 + 1234', '2471/2']);
    expect(lines('.5+.25')).toEqual(['0.5 + 0.25', '3/4']);
  });

  test('locale input and output', () => {
    expect(lines('1,5 + 2', DE)).toEqual(['1,5 + 2', '7/2']);
    expect(lines('1.234 + 1', DE)).toEqual(['1234 + 1', '1235']); // a dot is a group mark in de
    expect(lines('1,234 + 1', DE)).toEqual(['1,234 + 1', '1117/500']);
    expect(lines('max(1,5; 2) × 2', DE)).toEqual(['max(1,5; 2) × 2', '2 × 2', '4']); // ';' separates arguments where ',' is the decimal mark
    expect(lines('1 000,5 + 1', FR)).toEqual(['1000,5 + 1', '2003/2']);
    expect(lines('१२ + ३ × ४', HI)).toEqual(['१२ + ३ × ४', '१२ + १२', '२४']);
    expect(lines('sin(pi/6)', RAD)).not.toEqual(lines('sin(pi/6)'));
  });
});

describe('explain: limits', () => {
  test(`more than ${MAX_EXPLAIN_STEPS} steps are cut off, the value is still right`, () => {
    const src = Array.from({ length: 301 }, () => '1').join('+');
    const r = ok(src);
    expect(r.truncated).toBe(true);
    expect(r.steps).toHaveLength(MAX_EXPLAIN_STEPS);
    expect(show(r.value)).toBe('301');
    expect(r.steps[199].after).toBe(['201', ...Array.from({ length: 100 }, () => '1')].join(' + '));
    const exact = ok(Array.from({ length: 201 }, () => '1').join('+')); // exactly 200 steps: not truncated
    expect(exact.steps).toHaveLength(200);
    expect(exact.truncated).toBe(false);
    expect(exact.steps[199].after).toBe('201');
  });

  test('long flat chains and deep nesting neither throw nor overflow the stack', () => {
    const chain = ok(Array.from({ length: 4000 }, (_, i) => String(i % 7)).join('+'));
    expect(chain.truncated).toBe(true);
    expect(chain.steps).toHaveLength(MAX_EXPLAIN_STEPS);
    const postfix = explain('5' + '%'.repeat(400)); // a 400-deep postfix chain
    expect(postfix.ok && postfix.truncated && postfix.steps.length).toBe(MAX_EXPLAIN_STEPS);
    expect(postfix.ok && same(postfix.value, (calculate('5' + '%'.repeat(400)) as { value: Value }).value)).toBe(true);
    const nested = ok('('.repeat(150) + '1+1' + ')'.repeat(150) + '*2');
    expect(nested.steps.map((s) => s.result)).toEqual(['2', '4']);
    expect(nested.steps[0].depth).toBe(150);
    const signs = ok('-'.repeat(150) + '3'); // 150 nested unary minuses
    expect(show(signs.value)).toBe('3');
    expect(signs.steps.every((s) => s.rule === 'unary')).toBe(true);
  });

  test('never throws on hostile input', () => {
    for (const src of ['\u0000', '🙂+1', '1'.repeat(20000), ')('.repeat(50), '((((', 'sqrt', 'mod', '%', '!', '1e', '٣+٤', undefined as unknown as string]) {
      expect(() => explain(src)).not.toThrow();
      const r = explain(src), c = (() => { try { return calculate(src); } catch { return null; } })();
      if (c) expect(r.ok).toBe(c.ok);
    }
  });

  test('exported from the engine index', () => {
    expect(engine.explain).toBe(explain);
    expect(engine.STEP_RULES).toBe(STEP_RULES);
  });
});
