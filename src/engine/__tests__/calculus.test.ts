import { Rat } from '../rat';
import {
  Expr, parseExpr, formatExpr, simplify, evalExpr, evalRat, substitute, dependsOn, variablesOf,
  differentiate, nthDerivative, derivativeExpr, partial, gradient, secondPartials,
  integrate, definiteIntegral, doubleIntegralRect, limit, maclaurin, taylor, evalSeries, seriesTest,
  criticalPoints, inflectionPoints, newton, riemann, solveEquation, parametricSlope, arcLengthApprox, polarArea,
} from '../calculus';

const P = (s: string, vars: string[] = ['x']): Expr => {
  const e = parseExpr(s, vars);
  if (!e) throw new Error('parse failed: ' + s);
  return e;
};
const F = (s: string, vars?: string[]) => formatExpr(simplify(P(s, vars)));
const fmt = (s: string) => formatExpr(P(s));
const R = (s: string) => Rat.of(s);

/** deterministic PRNG (mulberry32) */
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** 5-point central difference of an Expr at x. */
const numDeriv = (e: Expr, x: number, v = 'x', env: Record<string, number> = {}): number => {
  const h = 1e-3;
  const f = (t: number) => evalExpr(e, { ...env, [v]: t });
  return (-f(x + 2 * h) + 8 * f(x + h) - 8 * f(x - h) + f(x - 2 * h)) / (12 * h);
};

const SAMPLE_X = [0.3, 0.7, 1.1, 1.9, 2.6, -0.4, -1.3];
const close = (a: number, b: number, tol = 1e-7) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

describe('parseExpr', () => {
  test('numbers and operators', () => {
    expect(evalExpr(P('1/2'))).toBe(0.5);
    expect(evalExpr(P('0.25 + 3/4'))).toBe(1);
    expect(evalExpr(P('.5'))).toBe(0.5);
    expect(evalExpr(P('2^3^2'))).toBe(512);
    expect(evalExpr(P('-x^2'), { x: 3 })).toBe(-9);
    expect(evalExpr(P('2^-1'))).toBe(0.5);
    expect(evalExpr(P('x^-2'), { x: 2 })).toBe(0.25);
    expect(evalExpr(P('--x'), { x: 3 })).toBe(3);
  });
  test('implicit multiplication', () => {
    expect(evalExpr(P('3x'), { x: 2 })).toBe(6);
    expect(evalExpr(P('2sin(x)'), { x: 0 })).toBe(0);
    expect(evalExpr(P('x(x+1)'), { x: 2 })).toBe(6);
    expect(evalExpr(P('2(x+1)'), { x: 2 })).toBe(6);
    expect(evalExpr(P('(x+1)(x-1)'), { x: 3 })).toBe(8);
    expect(evalExpr(P('3/4x'), { x: 4 })).toBe(3);
    expect(evalExpr(P('x^2 sin(x)'), { x: 2 })).toBeCloseTo(4 * Math.sin(2), 12);
    expect(evalExpr(P('2pi x'), { x: 1 })).toBeCloseTo(2 * Math.PI, 12);
    expect(evalExpr(P('ex'), { x: 2 })).toBeCloseTo(2 * Math.E, 12);
  });
  test('functions and aliases', () => {
    expect(evalExpr(P('ln(e)'))).toBe(1);
    expect(evalExpr(P('log(e^2)'))).toBeCloseTo(2, 12);
    expect(evalExpr(P('exp(1)'))).toBeCloseTo(Math.E, 12);
    expect(evalExpr(P('sqrt(16)'))).toBe(4);
    expect(evalExpr(P('abs(-3)'))).toBe(3);
    expect(evalExpr(P('|x - 5|'), { x: 2 })).toBe(3);
    expect(evalExpr(P('arcsin(1)'))).toBeCloseTo(Math.PI / 2, 12);
    expect(evalExpr(P('arctan(1)'))).toBeCloseTo(Math.PI / 4, 12);
    expect(evalExpr(P('acos(0)'))).toBeCloseTo(Math.PI / 2, 12);
    expect(evalExpr(P('sec(0)'))).toBe(1);
    expect(evalExpr(P('cot(1)'))).toBeCloseTo(1 / Math.tan(1), 12);
    expect(evalExpr(P('sin^2(x)'), { x: 1 })).toBeCloseTo(Math.sin(1) ** 2, 12);
    expect(evalExpr(P('SIN(X)'), { x: 1 })).toBeCloseTo(Math.sin(1), 12);
    expect(evalExpr(P('n!', ['n']), { n: 5 })).toBe(120);
  });
  test('unicode input', () => {
    expect(evalExpr(P('x² − 3'), { x: 3 })).toBe(6);
    expect(evalExpr(P('x³'), { x: 2 })).toBe(8);
    expect(evalExpr(P('x⁻¹'), { x: 4 })).toBe(0.25);
    expect(evalExpr(P('2×3 ÷ 4'))).toBe(1.5);
    expect(evalExpr(P('2·x'), { x: 4 })).toBe(8);
    expect(evalExpr(P('π'))).toBeCloseTo(Math.PI, 12);
    expect(evalExpr(P('√(x+1)'), { x: 3 })).toBe(2);
    expect(evalExpr(P('√9'))).toBe(3);
  });
  test('other variables', () => {
    expect(evalExpr(P('xy + y^2', ['x', 'y']), { x: 2, y: 3 })).toBe(15);
    expect(evalExpr(P('(-1)^n / 2^n', ['n']), { n: 3 })).toBe(-0.125);
    expect(evalExpr(P('2t+1', ['t']), { t: 2 })).toBe(5);
    expect(parseExpr('2y', ['x'])).toBeNull();
    expect(variablesOf(P('x*y + sin(z)', ['x', 'y', 'z']))).toEqual(['x', 'y', 'z']);
  });
  test('rejections never throw', () => {
    const bad = ['', '   ', '2*', '(x', 'x)', 'x^', '1/0', 'x/0', 'sin x', 'foo(x)', '2 3', 'x2', '+', '3x +', '((', 'x^^2', '1..2', '2y', 'x=1', '|x', 'sin()', '5!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!'.slice(0, 3) + '?'];
    for (const b of bad) expect([b, parseExpr(b)]).toEqual([b, null]);
    expect(parseExpr('x'.repeat(201))).toBeNull();
    expect(parseExpr('('.repeat(150) + 'x' + ')'.repeat(150))).toBeNull();
    expect(parseExpr('-'.repeat(150) + 'x')).toBeNull();
    expect(parseExpr('x^'.repeat(100) + 'x')).toBeNull();
    expect(() => parseExpr('9^999999999')).not.toThrow();
  });
});

describe('formatExpr', () => {
  test('polynomials and fractions', () => {
    expect(fmt('3x^2 - x/2 + 5')).toBe('3x² − x/2 + 5');
    expect(fmt('x^3 - 3x/2')).toBe('x³ − 3x/2');
    expect(fmt('-x^2 + x')).toBe('−x² + x');
    expect(fmt('(3/2)x^2')).toBe('3x²/2');
    expect(fmt('1/x')).toBe('1/x');
    expect(fmt('1/x^2')).toBe('1/x²');
    expect(fmt('1/(x+1)')).toBe('1/(x + 1)');
    expect(fmt('1/(2x)')).toBe('1/(2x)');
    expect(fmt('(x^2+1)/(x-3)')).toBe('(x² + 1)/(x − 3)');
    expect(fmt('x/(x+1)^2')).toBe('x/(x + 1)²');
  });
  test('functions, powers, products', () => {
    expect(fmt('sin(x)cos(x)')).toBe('sin(x)·cos(x)');
    expect(fmt('e^x')).toBe('e^x');
    expect(fmt('e^(2x)')).toBe('e^(2x)');
    expect(fmt('e^(-x)')).toBe('e^(−x)');
    expect(fmt('2sin(x)')).toBe('2sin(x)');
    expect(fmt('2(x+1)')).toBe('2(x + 1)');
    expect(fmt('x(x+1)')).toBe('x(x + 1)');
    expect(fmt('sqrt(1+x^2)')).toBe('sqrt(1 + x²)');
    expect(fmt('x^(1/3)')).toBe('x^(1/3)');
    expect(fmt('2^x')).toBe('2^x');
    expect(fmt('(x+1)^2')).toBe('(x + 1)²');
    expect(fmt('abs(x)')).toBe('|x|');
    expect(fmt('atan(2x)')).toBe('arctan(2x)');
    expect(fmt('2 pi x')).toBe('2πx');
    expect(formatExpr(P('x y', ['x', 'y']))).toBe('xy');
    expect(formatExpr(P('x^2'), { superscripts: false })).toBe('x^2');
    expect(formatExpr(P('x^12 + x^3'), { superscripts: false })).toBe('x^12 + x^3');
    expect(fmt('x^12')).toBe('x¹²');
  });
  test('round trip through the parser is numerically stable', () => {
    const srcs = ['3x^2 - x/2 + 5', 'sin(x)cos(x)', 'e^(2x)/(x+1)', 'sqrt(1+x^2)/x', '2^x - x^(1/3)', '(x^2+1)/(x-3)^2', '-x/2', 'ln(x)/x', 'atan(2x) abs(x-1)', 'x^-2 + 2x^-1', '1/(2(x+1))', '(1/2)^x * 3', 'x/(x^2+1)^(3/2)', '5 - (x - 2)^2', 'x(x+1)(x+2)^2'];
    for (const src of srcs) {
      const e = P(src);
      for (const s of [e, simplify(e)]) {
        const back = parseExpr(formatExpr(s));
        expect([src, back]).not.toEqual([src, null]);
        for (const x of [0.4, 1.7, 2.5, 3.9]) {
          const a = evalExpr(s, { x });
          const b = evalExpr(back!, { x });
          expect([src, x, close(a, b, 1e-9) || (Number.isNaN(a) && Number.isNaN(b))]).toEqual([src, x, true]);
        }
      }
    }
  });
});

describe('simplify', () => {
  test('constant folding and identities', () => {
    expect(F('2+3*4')).toBe('14');
    expect(F('x^0')).toBe('1');
    expect(F('x^1')).toBe('x');
    expect(F('1*x')).toBe('x');
    expect(F('0+x')).toBe('x');
    expect(F('0*x')).toBe('0');
    expect(F('x - x')).toBe('0');
    expect(F('x*x')).toBe('x²');
    expect(F('x/x')).toBe('1');
    expect(F('x^2/x')).toBe('x');
    expect(F('sqrt(x)*sqrt(x)')).toBe('x');
    expect(F('(1/2)^2')).toBe('1/4');
    expect(F('4^(1/2)')).toBe('2');
    expect(F('8^(1/3)')).toBe('2');
    expect(F('(1/4)^(1/2)')).toBe('1/2');
    expect(F('2^(-2)')).toBe('1/4');
    expect(F('sqrt(2)')).toBe('sqrt(2)');
    expect(F('x^2 * x^3')).toBe('x⁵');
  });
  test('like terms and polynomial expansion', () => {
    expect(F('3x + 2x - x')).toBe('4x');
    expect(F('x^2 + 3x + 1 + 2x^2 - 3x')).toBe('3x² + 1');
    expect(F('(x+1)^2')).toBe('x² + 2x + 1');
    expect(F('(x+1)(x-1)')).toBe('x² − 1');
    expect(F('(x-3)(x+2)(x+1)')).toBe('x³ − 7x − 6');
    expect(F('2(x+1)')).toBe('2x + 2');
    expect(F('-(x+1)')).toBe('−x − 1');
    expect(F('x(x+1)^3')).toBe('x⁴ + 3x³ + 3x² + x');
    expect(F('(x+y)^2', ['x', 'y'])).toBe('x² + 2xy + y²');
    expect(F('x*y + y*x', ['x', 'y'])).toBe('2xy');
    expect(F('sin(x) + 2sin(x)')).toBe('3sin(x)');
    expect(F('x^2 sin(x) - 2 sin(x) x^2')).toBe('−x²·sin(x)');
  });
  test('functions', () => {
    expect(F('e^(ln(x))')).toBe('x');
    expect(F('exp(ln(x))')).toBe('x');
    expect(F('ln(e^x)')).toBe('x');
    expect(F('ln(e)')).toBe('1');
    expect(F('ln(1)')).toBe('0');
    expect(F('e^0')).toBe('1');
    expect(F('e^x * e^x')).toBe('e^(2x)');
    expect(F('e^x / e^x')).toBe('1');
    expect(F('sin(0)')).toBe('0');
    expect(F('cos(0)')).toBe('1');
    expect(F('sin(-x)')).toBe('−sin(x)');
    expect(F('cos(-x)')).toBe('cos(x)');
    expect(F('sin(pi/6)')).toBe('1/2');
    expect(F('cos(pi)')).toBe('−1');
    expect(F('sin(pi)')).toBe('0');
    expect(F('abs(-3)')).toBe('3');
    expect(F('(sqrt(x))^2')).toBe('x');
    expect(F('(2x)^3')).toBe('8x³');
    expect(F('sqrt(4x)')).toBe('2sqrt(x)');
    expect(F('e^(3 ln(x))')).toBe('x³');
  });
  test('does not over-simplify', () => {
    expect(F('sqrt(x^2)')).toBe('sqrt(x²)');
    expect(F('(x^2)^(1/2)')).toBe('sqrt(x²)');
    expect(F('ln(x^2)')).toBe('ln(x²)');
    expect(F('(x^2+1)/(x-3)')).toBe('(x² + 1)/(x − 3)');
    expect(F('sin(x)(x+1)')).toBe('(x + 1)·sin(x)');
    expect(F('0^-1')).toBe('1/0');
    expect(F('0^0')).toBe('1');
    expect(() => simplify(P('9^999999999'))).not.toThrow();
    expect(() => simplify(P('(x+1)^1000'))).not.toThrow();
    expect(() => simplify(P('(x+y+1)^8', ['x', 'y']))).not.toThrow();
  });
  test('idempotent and numerically unchanged', () => {
    const srcs = [
      '3x^2 - x/2 + 5', '(x^2+1)/(x-3)', 'x^2 sin(x)', 'e^(2x)(x+1)', 'sqrt(1+x^2)', 'ln(x)/x', '(x+1)^3/(x-1)', 'x sin(x) cos(x)',
      '2^x x', '(x+1)^(1/2)(x-1)^(-1/2)', 'x/(x^2+1)^2', 'e^x/(1+e^x)', 'sin(x)^2 + cos(x)^2', '(sin(x)+1)(sin(x)-1)', 'tan(x)/x^2',
      'atan(x)/(1+x^2)', '1/(x(x+1))', 'x^3 e^(-x)', '(x^2-1)/(x^2+x-2)', '3/(2x^2) - 1/(4x)', 'abs(x-1)(x+2)', 'x^(2/3) + x^(-1/3)',
    ];
    for (const src of srcs) {
      const e = P(src);
      const s1 = simplify(e);
      const s2 = simplify(s1);
      expect([src, formatExpr(s2)]).toEqual([src, formatExpr(s1)]);
      for (const x of [0.37, 1.3, 2.9, -2.2]) {
        const a = evalExpr(e, { x });
        const b = evalExpr(s1, { x });
        expect([src, x, Number.isNaN(a) ? Number.isNaN(b) : close(a, b, 1e-9)]).toEqual([src, x, true]);
      }
    }
  });
  test('random expressions: simplify is stable and value-preserving', () => {
    const rand = rng(12345);
    const atoms = ['x', '2', '3', '1/2', 'e', 'sin(x)', 'cos(x)', 'ln(x)', 'x^2'];
    const gen = (d: number): string => {
      if (d === 0) return atoms[Math.floor(rand() * atoms.length)];
      const a = gen(d - 1);
      const b = gen(d - 1);
      switch (Math.floor(rand() * 6)) {
        case 0: return `(${a} + ${b})`;
        case 1: return `(${a} - ${b})`;
        case 2: return `(${a})(${b})`;
        case 3: return `(${a})/(${b} + 5)`;
        case 4: return `(${a})^2`;
        default: return `sin(${a})`;
      }
    };
    for (let k = 0; k < 60; k++) {
      const src = gen(3);
      const e = P(src);
      const s1 = simplify(e);
      expect([src, formatExpr(simplify(s1))]).toEqual([src, formatExpr(s1)]);
      for (const x of [0.6, 1.4, 2.2]) {
        const a = evalExpr(e, { x });
        const b = evalExpr(s1, { x });
        if (Number.isFinite(a) && Math.abs(a) < 1e8) expect([src, x, close(a, b, 1e-6)]).toEqual([src, x, true]);
      }
    }
  });
});

describe('evaluation helpers', () => {
  test('evalExpr', () => {
    expect(evalExpr(P('ln(x)'), { x: -1 })).toBeNaN();
    expect(evalExpr(P('1/x'), { x: 0 })).toBeNaN();
    expect(evalExpr(P('x'), {})).toBeNaN();
    expect(evalExpr(P('sqrt(x)'), { x: -4 })).toBeNaN();
    expect(evalExpr(P('x^(1/3)'), { x: -8 })).toBeCloseTo(-2, 12);
    expect(evalExpr(P('x^(2/3)'), { x: -8 })).toBeCloseTo(4, 12);
    expect(evalExpr(P('x^(1/2)'), { x: -8 })).toBeNaN();
    expect(evalExpr(P('asin(2)'))).toBeNaN();
  });
  test('evalRat', () => {
    const at = (s: string, x = '2') => evalRat(P(s), { x: R(x) })?.toString() ?? null;
    expect(at('x^2 + 1/2')).toBe('9/2');
    expect(at('sqrt(x+2)')).toBe('2');
    expect(at('sqrt(x)')).toBeNull();
    expect(at('1/x', '0')).toBeNull();
    expect(at('sin(x)', '0')).toBe('0');
    expect(at('cos(x)', '0')).toBe('1');
    expect(at('e^x', '0')).toBe('1');
    expect(at('ln(x)', '1')).toBe('0');
    expect(at('x^(-1/2)', '4')).toBe('1/2');
    expect(at('(x+1)^(3/2)', '3')).toBe('8');
    expect(at('x^(1/3)', '-8')).toBe('-2');
    expect(at('0^0', '1')).toBeNull();
    expect(at('2^100000', '1')).toBeNull();
  });
  test('substitute and dependsOn', () => {
    expect(formatExpr(substitute(P('x^2 + 1'), 'x', P('y+1', ['y'])))).toBe('y² + 2y + 2');
    expect(dependsOn(P('x*y', ['x', 'y']), 'y')).toBe(true);
    expect(dependsOn(P('x*y', ['x', 'y']), 'z')).toBe(false);
  });
});

describe('differentiate', () => {
  const D = (s: string, v = 'x', vars: string[] = [v]) => formatExpr(differentiate(P(s, vars), v).result);
  test('classic results are nicely formatted', () => {
    expect(D('x^2 sin(x)')).toBe('x²·cos(x) + 2x·sin(x)');
    expect(D('(x^2+1)/(x-3)')).toBe('(x² − 6x − 1)/(x − 3)²');
    expect(D('e^(2x)')).toBe('2e^(2x)');
    expect(D('ln(x)/x')).toBe('(1 − ln(x))/x²');
    expect(D('sqrt(1+x^2)')).toBe('x/sqrt(x² + 1)');
    expect(D('3x^2 - x/2 + 5')).toBe('6x − 1/2');
    expect(D('sin(x^2)')).toBe('2x·cos(x²)');
    expect(D('2^x')).toBe('2^x·ln(2)');
    expect(D('x^x')).toBe('x^x(ln(x) + 1)');
    expect(D('tan(x)')).toBe('1/cos(x)²');
    expect(D('atan(x)')).toBe('1/(x² + 1)');
    expect(D('asin(x)')).toBe('1/sqrt(1 − x²)');
    expect(D('1/x')).toBe('−1/x²');
    expect(D('x e^x')).toBe('x·e^x + e^x');
    expect(D('5')).toBe('0');
    expect(D('x')).toBe('1');
    expect(D('x^(1/3)')).toBe('1/(3x^(2/3))');
    expect(D('abs(x)')).toBe('x/|x|');
    expect(D('e^x')).toBe('e^x');
    expect(D('ln(x)')).toBe('1/x');
    expect(D('sin(x)cos(x)')).toBe('cos(x)² − sin(x)²');
    expect(D('x^3', 'x')).toBe('3x²');
    expect(D('pi x')).toBe('π');
  });
  test('steps name the rules and print readable strings', () => {
    const rules = (s: string) => differentiate(P(s)).steps.map((st) => st.rule);
    expect(rules('x^2 sin(x)')[0]).toBe('product');
    expect(rules('(x^2+1)/(x-3)')[0]).toBe('quotient');
    expect(rules('sin(x^2)')[0]).toBe('chain');
    expect(rules('3x^2')[0]).toBe('constant-multiple');
    expect(rules('x^2 + x')[0]).toBe('sum');
    expect(rules('x^5')).toEqual(['power']);
    expect(rules('7')).toEqual(['constant']);
    expect(rules('x')).toEqual(['identity']);
    expect(rules('2^x')[0]).toBe('exponential');
    expect(rules('x^x')[0]).toBe('logarithmic');
    const st = differentiate(P('x^2 sin(x)')).steps[0];
    expect(st).toEqual({ rule: 'product', from: 'x²·sin(x)', to: '2x·sin(x) + x²·cos(x)' });
    expect(differentiate(P('(x^2+1)/(x-3)')).steps[0].to).toBe('(2x·(x − 3) − (x² + 1))/(x − 3)²');
    expect(differentiate(P('sin(x^2)')).steps[0].to).toBe('cos(x²)·2x');
    expect(differentiate(P('(3x+1)^5')).steps[0].to).toBe('5(3x + 1)⁴·3');
    const long = differentiate(P('x sin(x) e^x ln(x) atan(x) + x^2 cos(x) + (x+1)^3 tan(x) + e^x sin(x) + ln(x)^2 + x^4 + x^5 + x^6'));
    expect(long.steps.length).toBeLessThanOrEqual(12);
  });
  test('every derivative matches a numerical central difference', () => {
    const srcs = [
      'x^2 sin(x)', '(x^2+1)/(x-3)', 'e^(2x)', 'ln(x)/x', 'sqrt(1+x^2)', '3x^2 - x/2 + 5', 'sin(x^2)', '(3x+1)^5', '2^x', 'x^x', 'tan(x)', 'atan(x)',
      'asin(x/3)', 'acos(x/3)', 'abs(x-1)', 'x e^x', 'sin(x)cos(x)', 'e^(-x^2)', 'x/(x^2+1)', 'ln(sin(x)+2)', 'sqrt(x)/(1+x)', 'x^(1/3) + x^(2/3)',
      'e^x sin(x)', 'ln(x^2+1)', 'x^2 ln(x)', '(x+1)^(x)', 'sin(cos(x))', 'tan(x)/x', 'cos(x)^3', 'ln(ln(x+3))', 'e^(e^x)', 'x^3 e^(-x) sin(2x)',
      '1/(1+e^(-x))', '(2x+1)/(3x-2)', 'x^2/(x+1)^3', 'sqrt(x^2+4x+5)', 'atan(x)/x', 'x atan(x) - ln(1+x^2)/2', '(1+x)^(1/2)/(1-x)^(1/2)', '5^(2x) x', 'sin(x)^2 + cos(x)^2',
      'x sin(1/x)', 'e^(x^2) / x', '2x^3 - 5x + 7/x', '(sin(x) + cos(x))^2', 'ln(x) ^ 2', 'x^-2', 'x^2.5',
    ];
    for (const src of srcs) {
      const e = P(src);
      const d = derivativeExpr(e);
      let checked = 0;
      for (const x of SAMPLE_X) {
        const num = numDeriv(e, x);
        const sym = evalExpr(d, { x });
        const ok = Number.isFinite(num) && Number.isFinite(sym);
        if (ok) { checked++; expect([src, x, close(num, sym, 1e-5)]).toEqual([src, x, true]); }
      }
      expect([src, checked >= 2]).toEqual([src, true]);
      const again = simplify(d);
      expect(formatExpr(again)).toBe(formatExpr(d));
    }
  });
  test('random expression derivatives', () => {
    const rand = rng(777);
    const atoms = ['x', '2', '3', 'x^2', 'sin(x)', 'cos(x)', 'e^x', 'ln(x+3)', 'atan(x)'];
    const gen = (d: number): string => {
      if (d === 0) return atoms[Math.floor(rand() * atoms.length)];
      const a = gen(d - 1);
      const b = gen(d - 1);
      switch (Math.floor(rand() * 7)) {
        case 0: return `(${a} + ${b})`;
        case 1: return `(${a} - ${b})`;
        case 2: return `(${a})(${b})`;
        case 3: return `(${a})/(${b}^2 + 1)`;
        case 4: return `sin(${a})`;
        case 5: return `atan(${a})`;
        default: return `e^((${a})/4)`;
      }
    };
    let total = 0;
    for (let k = 0; k < 50; k++) {
      const src = gen(3);
      const e = P(src);
      const d = derivativeExpr(e);
      for (const x of [0.5, 1.2, 2.1]) {
        const num = numDeriv(e, x);
        const sym = evalExpr(d, { x });
        if (Number.isFinite(num) && Number.isFinite(sym) && Math.abs(num) < 1e6) { total++; expect([src, x, close(num, sym, 1e-4)]).toEqual([src, x, true]); }
      }
    }
    expect(total).toBeGreaterThan(80);
  });
  test('higher derivatives', () => {
    expect(formatExpr(nthDerivative(P('x^4'), 2).result)).toBe('12x²');
    expect(formatExpr(nthDerivative(P('x^4'), 5).result)).toBe('0');
    expect(formatExpr(nthDerivative(P('sin(x)'), 4).result)).toBe('sin(x)');
    expect(formatExpr(nthDerivative(P('e^(2x)'), 3).result)).toBe('8e^(2x)');
    expect(formatExpr(nthDerivative(P('ln(x)'), 3).result)).toBe('2/x³');
    expect(formatExpr(nthDerivative(P('x^3'), 0).result)).toBe('x³');
    const r = nthDerivative(P('x^3'), 3);
    expect(r.steps.map((s) => s.to)).toEqual(['3x²', '6x', '6']);
  });
  test('partial derivatives, gradient, Hessian', () => {
    const f = P('x^2 y + sin(y)', ['x', 'y']);
    expect(formatExpr(partial(f, 'x').result)).toBe('2xy');
    expect(formatExpr(partial(f, 'y').result)).toBe('x² + cos(y)');
    expect(partial(f, 'x').steps[0].rule).toBe('partial');
    const g = gradient(f, ['x', 'y']);
    expect(g.map((c) => c.variable)).toEqual(['x', 'y']);
    expect(g.map((c) => formatExpr(c.result))).toEqual(['2xy', 'x² + cos(y)']);
    const h = secondPartials(f, ['x', 'y']);
    expect(h.map((c) => `${c.row}${c.col}:${formatExpr(c.result)}`)).toEqual(['xx:2y', 'xy:2x', 'yx:2x', 'yy:−sin(y)']);
    expect(formatExpr(derivativeExpr(P('x y z', ['x', 'y', 'z']), 'y'))).toBe('xz');
  });
  test('factorial is rejected explicitly', () => {
    expect(() => differentiate(P('n!', ['n']), 'n')).toThrow(RangeError);
  });
});

describe('integrate', () => {
  const I = (src: string, v = 'x') => {
    const r = integrate(P(src), v);
    return r ? formatExpr(r.result) : null;
  };
  test('polynomial and power rules', () => {
    expect(I('x^2')).toBe('x³/3');
    expect(I('3x^2 - x/2 + 5')).toBe('x³ − x²/4 + 5x');
    expect(I('x^(1/3)')).toBe('3x^(4/3)/4');
    expect(I('x^-2')).toBe('−1/x');
    expect(I('sqrt(x)')).toBe('2x^(3/2)/3');
    expect(I('5')).toBe('5x');
    expect(I('(2x+3)^5')).toBe('16x⁶/3 + 48x⁵ + 180x⁴ + 360x³ + 405x² + 243x');
  });
  test('1/x, exponentials, trig', () => {
    expect(I('1/x')).toBe('ln(|x|)');
    expect(I('1/(2x+1)')).toBe('ln(|2x + 1|)/2');
    expect(I('e^(2x)')).toBe('e^(2x)/2');
    expect(I('2^x')).toBe('2^x/ln(2)');
    expect(I('sin(3x)')).toBe('−cos(3x)/3');
    expect(I('cos(x)')).toBe('sin(x)');
    expect(I('tan(x)')).toBe('−ln(|cos(x)|)');
    expect(I('1/cos(x)^2')).toBe('tan(x)');
    expect(I('sqrt(2x+1)')).toBe('(2x + 1)^(3/2)/3');
    expect(I('abs(x)')).toBe('x·|x|/2');
  });
  test('arctan and algebraic forms', () => {
    expect(I('1/(x^2+4)')).toBe('arctan(x/2)/2');
    expect(I('1/(x^2+1)')).toBe('arctan(x)');
    expect(I('1/sqrt(1-x^2)')).toBe('arcsin(x)');
    expect(I('x/(x^2+1)')).toBe('ln(x² + 1)/2');
  });
  test('u-substitution', () => {
    expect(I('2x cos(x^2)')).toBe('sin(x²)');
    expect(I('x e^(x^2)')).toBe('e^(x²)/2');
    expect(I('ln(x)/x')).toBe('ln(x)²/2');
    expect(I('sin(x)cos(x)')).toMatch(/sin\(x\)²\/2|−cos\(x\)²\/2/);
    expect(I('sqrt(1+x^2)*x')).toBe('(x² + 1)^(3/2)/3');
    expect(I('e^x/(1+e^x)')).toBe('ln(|e^x + 1|)');
    expect(I('1/(x ln(x))')).toBe('ln(|ln(x)|)');
  });
  test('integration by parts', () => {
    expect(I('x e^x')).toBe('x·e^x − e^x');
    expect(I('x sin(x)')).toBe('−x·cos(x) + sin(x)');
    expect(I('x^2 cos(x)')).toBe('x²·sin(x) + 2x·cos(x) − 2sin(x)');
    expect(I('ln(x)')).toBe('−x + x·ln(x)');
    expect(I('x ln(x)')).toBe('−x²/4 + x²·ln(x)/2');
    expect(I('atan(x)')).toBe('x·arctan(x) − ln(x² + 1)/2');
    expect(I('asin(x)')).toBe('x·arcsin(x) + sqrt(1 − x²)');
    expect(I('e^x sin(x)')).toBe('(−cos(x) + sin(x))·e^x/2');
  });
  test('rational functions: partial fractions', () => {
    expect(I('1/(x^2-1)')).toBe('ln(|x − 1|)/2 − ln(|x + 1|)/2');
    expect(I('1/(x(x+1))')).toBe('−ln(|x + 1|) + ln(|x|)');
    expect(I('x^3/(x+1)')).toBe('x³/3 − x²/2 + x − ln(|x + 1|)');
    expect(I('1/(x^2+2x+5)')).toBe('arctan(x/2 + 1/2)/2');
  });
  test('trig powers', () => {
    expect(I('sin(x)^2')).toBe('x/2 − sin(2x)/4');
    expect(I('cos(x)^3')).toBe('−sin(x)³/3 + sin(x)');
    expect(I('tan(x)^2')).toBe('−x + tan(x)');
  });
  test('unsupported integrands return null', () => {
    expect(I('e^(x^2)')).toBeNull();
    expect(I('sin(x)/x')).toBeNull();
    expect(I('x^x')).toBeNull();
    expect(integrate(P('n!', ['n']), 'n')).toBeNull();
  });
  test('integration with respect to another variable keeps the rest constant', () => {
    expect(formatExpr(integrate(P('x y', ['x', 'y']), 'y')!.result)).toBe('xy²/2');
    expect(formatExpr(integrate(P('a x', ['x', 'a']), 'x')!.result)).toBe('ax²/2');
  });
  test('worked steps are present and name their rules', () => {
    const r = integrate(P('x^2 e^(2x)'))!;
    expect(r.steps.length).toBeGreaterThan(0);
    expect(r.steps.length).toBeLessThanOrEqual(12);
    expect(r.steps.some((st) => st.rule === 'parts')).toBe(true);
    expect(integrate(P('2x cos(x^2)'))!.steps.some((st) => st.rule === 'substitution')).toBe(true);
    expect(integrate(P('x^3'))!.steps[0].rule).toBe('power');
  });
  const catalogue = [
    'x^2', '3x^2 - x/2 + 5', '1/x', 'e^(2x)', '2^x', 'sin(3x)', 'cos(x)', 'tan(x)', '1/cos(x)^2', '1/(2x+1)', '1/(x^2+4)', 'sqrt(2x+1)', 'x e^x', 'x^2 e^(2x)',
    'x sin(x)', 'x^2 cos(x)', 'x^3 e^(-x)', 'ln(x)', 'x ln(x)', 'x^2 ln(x)', 'atan(x)', '2x cos(x^2)', 'x/(x^2+1)', 'x e^(x^2)', 'sin(x)^2', 'cos(x)^3', 'sin(x)^2 cos(x)',
    '1/(x^2-1)', '(x+1)/(x^2+x-2)', '1/(x(x+1))', 'x^3/(x+1)', '1/sqrt(1-x^2)', '1/sqrt(x^2+1)', '1/sqrt(x^2-1)', 'e^x sin(x)', 'e^(2x) cos(3x)', 'ln(x)/x', 'sqrt(1+x^2)*x',
    'x^(1/3)', '(2x+3)^5', '1/(x^2+2x+5)', 'asin(x)', 'x/(x^2+2x+5)', 'e^x/(1+e^x)', 'tan(x)^2', '1/(x ln(x))', 'sqrt(x)', 'sin(x)cos(x)', 'x^2/(x^2+1)', 'x^4 + 1/x^2',
    '(x^2+1)/(x^2-1)', '1/(x^2(x+1))', 'x cos(2x+1)', 'e^(3x+1)', 'cos(x)^2 sin(x)^3', '3^x', 'abs(x-1)', '1/(1-x)^2', 'x sqrt(x^2+4)', 'sin(x) e^(cos(x))',
  ];
  test.each(catalogue)('d/dx of ∫ %s equals the integrand', (src) => {
    const f = P(src);
    const r = integrate(f);
    expect(r).not.toBeNull();
    let checked = 0;
    for (const x of [0.35, 0.8, 1.45, 2.3, 3.1, -0.6, -1.7]) {
      const target = evalExpr(f, { x });
      const approx = numDeriv(r!.result, x);
      if (Number.isFinite(target) && Number.isFinite(approx)) { checked++; expect([src, x, close(target, approx, 1e-5)]).toEqual([src, x, true]); }
    }
    expect(checked).toBeGreaterThanOrEqual(2);
  });
});

describe('definiteIntegral', () => {
  const D = (src: string, a: string, b: string) => definiteIntegral(P(src), R(a), R(b));
  test('exact rational results', () => {
    expect(D('x^2', '0', '3').exact?.toString()).toBe('9');
    expect(D('x^2', '3', '0').exact?.toString()).toBe('-9');
    expect(D('1/x^2', '1', '2').exact?.toString()).toBe('1/2');
    expect(D('sqrt(x)', '0', '4').exact?.toString()).toBe('16/3');
    expect(D('abs(x)', '-1', '2').exact?.toString()).toBe('5/2');
    expect(D('3x^2 - x/2 + 5', '0', '2').exact?.toString()).toBe('17');
    expect(D('x^2', '1', '1').exact?.toString()).toBe('0');
    expect(D('x e^(x^2)', '0', '0').exact?.toString()).toBe('0');
  });
  test('irrational results come with approx and symbolic text', () => {
    const r = D('sin(x)', '0', '1');
    expect(r.exact).toBeNull();
    expect(r.approx).toBeCloseTo(1 - Math.cos(1), 12);
    expect(r.exactText).toBe('1 − cos(1)');
    expect(D('1/x', '1', '2').approx).toBeCloseTo(Math.LN2, 12);
    expect(D('1/(1+x^2)', '0', '1').exactText).toBe('π/4');
    expect(D('e^x', '0', '1').exactText).toBe('e − 1');
    expect(D('1/(x^2+1)', '-1', '1').approx).toBeCloseTo(Math.PI / 2, 12);
  });
  test('no elementary antiderivative falls back to adaptive Simpson', () => {
    const r = D('e^(x^2)', '0', '1');
    expect(r.method).toBe('simpson');
    expect(r.exact).toBeNull();
    expect(r.approx).toBeCloseTo(1.4626517459, 8);
    expect(D('sin(x)/x', '1', '2').approx).toBeCloseTo(0.6593299064, 8);
  });
  test('poles inside the interval are reported as divergent, never as a finite number', () => {
    for (const [src, a, b] of [['1/x^2', '-1', '1'], ['1/x', '-1', '1'], ['tan(x)', '0', '2'], ['1/x', '0', '1'], ['1/(x-1)^2', '0', '2']] as const) {
      const r = D(src, a, b);
      expect([src, r.exact, Number.isNaN(r.approx)]).toEqual([src, null, true]);
      expect(r.steps.length).toBeGreaterThan(1);
    }
    expect(Number.isNaN(D('ln(x)', '-2', '-1').approx)).toBe(true);
  });
  test('improper integrals that converge', () => {
    expect(D('1/sqrt(x)', '0', '1').exact?.toString()).toBe('2');
    expect(D('ln(x)', '0', '1').exact?.toString()).toBe('-1');
    expect(D('ln(abs(x))', '-1', '1').approx).toBeCloseTo(-2, 6);
    expect(D('1/sqrt(x)', '0', '1').improper).toBe(true);
  });
  test('agrees with Riemann/Simpson sums', () => {
    for (const [src, a, b] of [['x^3 - x', '0', '2'], ['cos(x)^2', '0', '3'], ['x e^x', '-1', '1'], ['1/(x^2+2x+5)', '0', '4'], ['sqrt(1+x^2)', '0', '2']] as const) {
      const exactish = D(src, a, b).approx;
      const sim = riemann(P(src), Number(a), Number(b), 2000, 'simpson').value;
      expect([src, close(exactish, sim, 1e-8)]).toEqual([src, true]);
    }
  });
});

describe('doubleIntegralRect', () => {
  const E = (src: string, xr: [string, string], yr: [string, string]) => doubleIntegralRect(P(src, ['x', 'y']), [R(xr[0]), R(xr[1])], [R(yr[0]), R(yr[1])]);
  test('x·y over [0,2]×[0,3] is 9', () => {
    const r = E('x*y', ['0', '2'], ['0', '3']);
    expect(r.value?.toString()).toBe('9');
    expect(r.exact).toBe(true);
    expect(r.approx).toBe(9);
    expect(r.steps.length).toBeGreaterThanOrEqual(3);
  });
  test('other polynomial integrands are exact', () => {
    expect(E('x^2 + y^2', ['0', '1'], ['0', '1']).value?.toString()).toBe('2/3');
    expect(E('3x y^2 + 1', ['-1', '1'], ['0', '2']).value?.toString()).toBe('4');
    expect(E('1', ['0', '5'], ['0', '4']).value?.toString()).toBe('20');
  });
  test('non-rational results are approximate', () => {
    const r = E('e^(x*y)', ['0', '1'], ['0', '1']);
    expect(r.exact).toBe(false);
    expect(r.value).toBeNull();
    expect(r.approx).toBeCloseTo(1.3179021515, 6);
    const s = E('sin(x) y', ['0', '1'], ['0', '1']);
    expect(s.approx).toBeCloseTo((1 - Math.cos(1)) / 2, 8);
  });
});

describe('limit', () => {
  const L = (src: string, at: Parameters<typeof limit>[1], side: 'both' | 'left' | 'right' = 'both') => limit(P(src), at, side);
  test('the brief\'s known limits', () => {
    expect(L('sin(x)/x', R('0')).value?.toString()).toBe('1');
    expect(L('(x^2-1)/(x-1)', R('1')).value?.toString()).toBe('2');
    expect(L('1/x', R('0'), 'right').kind).toBe('inf');
    expect(L('1/x', R('0')).kind).toBe('dne');
    expect(L('(2x+1)/(x-3)', 'inf').value?.toString()).toBe('2');
    expect(L('x/e^x', 'inf').value?.toString()).toBe('0');
    expect(L('(e^x-1)/x', R('0')).value?.toString()).toBe('1');
  });
  test('infinite limits and sign analysis', () => {
    expect(L('1/x', R('0'), 'left').kind).toBe('-inf');
    expect(L('1/x^2', R('0')).kind).toBe('inf');
    expect(L('1/(x-1)', R('1'), 'left').kind).toBe('-inf');
    expect(L('(x^2+1)/(x-3)', R('3')).kind).toBe('dne');
    expect(L('x^3', '-inf').kind).toBe('-inf');
    expect(L('x^3 - x', 'inf').kind).toBe('inf');
    expect(L('ln(x)', 'inf').kind).toBe('inf');
    expect(L('ln(x)', R('0'), 'right').kind).toBe('-inf');
    expect(L('e^x', 'inf').kind).toBe('inf');
    expect(L('e^x', '-inf').value?.toString()).toBe('0');
  });
  test('rational functions at infinity by degree', () => {
    expect(L('(3x^2+1)/(x^2-5)', '-inf').value?.toString()).toBe('3');
    expect(L('x/(x^2+1)', 'inf').value?.toString()).toBe('0');
    expect(L('(x^3+1)/(2x^2)', 'inf').kind).toBe('inf');
    expect(L('(x^3+1)/(2x^2)', '-inf').kind).toBe('-inf');
    expect(L('1/x', 'inf').value?.toString()).toBe('0');
  });
  test('removable discontinuities by cancellation', () => {
    expect(L('(x^2-4)/(x-2)', R('2')).value?.toString()).toBe('4');
    expect(L('(x-1)/(x^2-1)', R('1')).value?.toString()).toBe('1/2');
    expect(L('(x^3-8)/(x-2)', R('2')).value?.toString()).toBe('12');
    expect(L('x^2', R('2')).value?.toString()).toBe('4');
    expect(L('5', R('2')).value?.toString()).toBe('5');
  });
  test("L'Hôpital: one step line per round", () => {
    const r = L('(1-cos(x))/x', R('0'));
    expect(r.value?.toString()).toBe('0');
    expect(r.steps.filter((st) => st.includes("L'Hôpital")).length).toBe(1);
    const r2 = L('x^2/e^x', 'inf');
    expect(r2.value?.toString()).toBe('0');
    expect(r2.steps.filter((st) => st.includes("L'Hôpital")).length).toBeGreaterThanOrEqual(2);
    expect(L('(sin(x)-x)/x^3', R('0')).value?.toString()).toBe('-1/6');
    expect(L('(cos(x)-1)/x^2', R('0')).value?.toString()).toBe('-1/2');
    expect(L('ln(x)/x', 'inf').value?.toString()).toBe('0');
    expect(L('(e^x-1-x)/x^2', R('0')).value?.toString()).toBe('1/2');
  });
  test("L'Hôpital that has no limit is inconclusive, not 'does not exist'", () => {
    const r = L('(x+sin(x))/x', 'inf');
    expect(r.kind).toBe('value');
    expect(r.value?.toString()).toBe('1');
    expect(r.steps.join(' ')).toContain('inconclusive');
  });
  test('indeterminate products and powers', () => {
    expect(L('x*ln(x)', R('0'), 'right').value?.toString()).toBe('0');
    const e = L('(1+1/x)^x', 'inf');
    expect(e.kind).toBe('value');
    expect(e.approx).toBeCloseTo(Math.E, 8);
    expect(e.exactText).toBe('e');
    expect(L('(1+x)^(1/x)', R('0'), 'right').exactText).toBe('e');
    expect(L('x^x', R('0'), 'right').value?.toString()).toBe('1');
    expect(L('sqrt(x^2+1)-x', 'inf').value?.toString()).toBe('0');
  });
  test('oscillation, one-sided disagreement and domain edges', () => {
    expect(L('|x|/x', R('0')).kind).toBe('dne');
    expect(L('|x|/x', R('0'), 'right').value?.toString()).toBe('1');
    expect(L('|x|/x', R('0'), 'left').value?.toString()).toBe('-1');
    expect(L('sin(1/x)', R('0')).kind).toBe('dne');
    expect(L('sin(x)', 'inf').kind).toBe('dne');
    expect(L('x sin(1/x)', R('0')).value?.toString()).toBe('0');
    expect(L('sqrt(x)', R('0')).value?.toString()).toBe('0');
    expect(L('sqrt(x)', R('0'), 'left').kind).toBe('dne');
    expect(L('ln(x)', R('-1')).kind).toBe('dne');
  });
  test('constants with irrational limits are labelled', () => {
    expect(L('atan(x)', 'inf').exactText).toBe('π/2');
    expect(L('tan(x)', R('1')).approx).toBeCloseTo(Math.tan(1), 10);
  });
  test('steps explain themselves', () => {
    const r = L('(x^2-1)/(x-1)', R('1'));
    expect(r.steps[0]).toContain('lim');
    expect(r.steps.length).toBeGreaterThanOrEqual(2);
    expect(limit(P('x*y', ['x', 'y']), R('0')).kind).toBe('dne');
  });
});

describe('Taylor and Maclaurin series', () => {
  const M = (src: string, n: number) => maclaurin(P(src), n)?.text ?? null;
  test('standard Maclaurin series have exact coefficients', () => {
    expect(M('e^x', 5)).toBe('1 + x + x²/2 + x³/6 + x⁴/24 + x⁵/120');
    expect(M('sin(x)', 7)).toBe('x − x³/6 + x⁵/120 − x⁷/5040');
    expect(M('cos(x)', 6)).toBe('1 − x²/2 + x⁴/24 − x⁶/720');
    expect(M('1/(1-x)', 5)).toBe('1 + x + x² + x³ + x⁴ + x⁵');
    expect(M('ln(1+x)', 5)).toBe('x − x²/2 + x³/3 − x⁴/4 + x⁵/5');
    expect(M('atan(x)', 7)).toBe('x − x³/3 + x⁵/5 − x⁷/7');
    expect(M('tan(x)', 7)).toBe('x + x³/3 + 2x⁵/15 + 17x⁷/315');
    expect(M('sqrt(1+x)', 4)).toBe('1 + x/2 − x²/8 + x³/16 − 5x⁴/128');
    expect(M('(1+x)^(-2)', 4)).toBe('1 − 2x + 3x² − 4x³ + 5x⁴');
    expect(M('e^(2x)', 4)).toBe('1 + 2x + 2x² + 4x³/3 + 2x⁴/3');
    expect(M('asin(x)', 5)).toBe('x + x³/6 + 3x⁵/40');
    expect(M('x e^x', 4)).toBe('x + x² + x³/2 + x⁴/6');
    expect(M('e^x/(1-x)', 3)).toBe('1 + 2x + 5x²/2 + 8x³/3');
    expect(M('x^2+3x', 5)).toBe('3x + x²');
  });
  test('terms are exposed as plain data', () => {
    const r = maclaurin(P('e^x'), 3)!;
    expect(r.terms.map((t) => [t.power, t.coeff.toString()])).toEqual([[0, '1'], [1, '1'], [2, '1/2'], [3, '1/6']]);
    expect(r.degree).toBe(3);
  });
  test('Taylor series about other centres', () => {
    expect(taylor(P('ln(x)'), R('1'), 4)!.text).toBe('(x − 1) − (x − 1)²/2 + (x − 1)³/3 − (x − 1)⁴/4');
    expect(taylor(P('1/x'), R('1'), 3)!.text).toBe('1 − (x − 1) + (x − 1)² − (x − 1)³');
    expect(taylor(P('sqrt(x)'), R('4'), 2)!.text).toBe('2 + (x − 4)/4 − (x − 4)²/64');
    expect(taylor(P('x^3'), R('-1'), 3)!.text).toBe('−1 + 3(x + 1) − 3(x + 1)² + (x + 1)³');
  });
  test('irrational coefficients and singular points give null', () => {
    expect(maclaurin(P('cos(x+1)'), 3)).toBeNull();
    expect(taylor(P('e^x'), R('1'), 3)).toBeNull();
    expect(maclaurin(P('abs(x)'), 3)).toBeNull();
    expect(maclaurin(P('ln(x)'), 3)).toBeNull();
    expect(maclaurin(P('1/x'), 3)).toBeNull();
    expect(taylor(P('sin(x)'), R('1'), 3)).toBeNull();
  });
  test('polynomials approximate the function near the centre', () => {
    for (const [src, x] of [['e^x', 0.3], ['sin(x)', 0.5], ['cos(x)', -0.4], ['ln(1+x)', 0.2], ['atan(x)', 0.3], ['1/(1-x)', 0.2]] as const) {
      const s = maclaurin(P(src), 11)!;
      expect([src, close(evalSeries(s, x), evalExpr(P(src), { x }), 1e-6)]).toEqual([src, true]);
    }
  });
});

describe('seriesTest', () => {
  const S = (src: string, from = 1) => seriesTest(P(src, ['n']), 'n', from);
  test('geometric series have exact sums', () => {
    const a = S('1/2^n');
    expect([a.verdict, a.test, a.sum?.toString()]).toEqual(['converges', 'geometric', '1']);
    const b = S('(1/2)^n', 0);
    expect(b.sum?.toString()).toBe('2');
    const c = S('(-1)^n/2^n');
    expect([c.verdict, c.sum?.toString()]).toEqual(['converges', '-1/3']);
    const d = S('3*(2/3)^n', 0);
    expect(d.sum?.toString()).toBe('9');
    expect(S('3^n/2^n')).toMatchObject({ verdict: 'diverges', test: 'geometric' });
    expect(S('(-1)^n')).toMatchObject({ verdict: 'diverges' });
  });
  test('p-series', () => {
    expect(S('1/n')).toMatchObject({ verdict: 'diverges', test: 'p-series' });
    expect(S('1/n^2')).toMatchObject({ verdict: 'converges', test: 'p-series' });
    expect(S('1/n^2').approx).toBeCloseTo(Math.PI ** 2 / 6, 3);
    expect(S('1/sqrt(n)')).toMatchObject({ verdict: 'diverges', test: 'p-series' });
    expect(S('1/n^(3/2)')).toMatchObject({ verdict: 'converges', test: 'p-series' });
    expect(S('4/n^3')).toMatchObject({ verdict: 'converges', test: 'p-series' });
  });
  test('telescoping series have exact sums', () => {
    const a = S('1/(n(n+1))');
    expect([a.verdict, a.test, a.sum?.toString()]).toEqual(['converges', 'telescoping', '1']);
    expect(S('1/(n(n+2))').sum?.toString()).toBe('3/4');
    expect(S('1/(n^2-1)', 2).sum?.toString()).toBe('3/4');
    expect(S('1/(n^2+3n+2)').sum?.toString()).toBe('1/2');
    expect(S('1/(n(n+1))', 3).sum?.toString()).toBe('1/3');
  });
  test('divergence test', () => {
    expect(S('n/(n+1)')).toMatchObject({ verdict: 'diverges', test: 'divergence' });
    expect(S('5')).toMatchObject({ verdict: 'diverges', test: 'divergence' });
    expect(S('sin(n)')).toMatchObject({ verdict: 'diverges', test: 'divergence' });
    expect(S('n!/2^n')).toMatchObject({ verdict: 'diverges' });
  });
  test('alternating series: absolute vs conditional convergence', () => {
    const a = S('(-1)^n/n');
    expect(a).toMatchObject({ verdict: 'converges', test: 'alternating' });
    expect(a.approx).toBeCloseTo(-Math.LN2, 3);
    expect(a.steps.join(' ')).toContain('conditionally');
    expect(S('(-1)^n/n^2').steps.join(' ')).toContain('absolutely');
    expect(S('(-1)^n/sqrt(n)').verdict).toBe('converges');
    expect(S('(-1)^n*n/(n+1)').verdict).toBe('diverges');
  });
  test('ratio and root tests', () => {
    expect(S('n/2^n')).toMatchObject({ verdict: 'converges', test: 'ratio' });
    expect(S('2^n/n!')).toMatchObject({ verdict: 'converges', test: 'ratio' });
    expect(S('1/n!')).toMatchObject({ verdict: 'converges', test: 'ratio' });
    expect(S('n^2/3^n')).toMatchObject({ verdict: 'converges', test: 'ratio' });
    expect(S('(n/(2n+1))^n')).toMatchObject({ verdict: 'converges', test: 'root' });
    expect(S('(2n/(n+1))^n')).toMatchObject({ verdict: 'diverges' });
  });
  test('comparison and integral tests', () => {
    expect(S('1/(n^2+1)')).toMatchObject({ verdict: 'converges', test: 'comparison' });
    expect(S('n/(n^2+1)')).toMatchObject({ verdict: 'diverges', test: 'comparison' });
    expect(S('(n+1)/n^3')).toMatchObject({ verdict: 'converges', test: 'comparison' });
    expect(S('sin(n)/n^2')).toMatchObject({ verdict: 'converges', test: 'comparison' });
    expect(S('ln(n)/n', 2)).toMatchObject({ verdict: 'diverges', test: 'comparison' });
    expect(S('1/(n ln(n))', 2)).toMatchObject({ verdict: 'diverges', test: 'integral' });
    expect(S('1/(n ln(n)^2)', 2)).toMatchObject({ verdict: 'converges', test: 'integral' });
  });
  test('gives up honestly instead of guessing', () => {
    const r = S('1/(n^2 + sin(n))');
    expect(['converges', 'inconclusive']).toContain(r.verdict);
    const u = seriesTest(P('1/(n-3)', ['n']), 'n', 1);
    expect(u.verdict).toBe('inconclusive');
    expect(u.steps.join(' ')).toContain('not defined');
  });
  test('every result carries steps', () => {
    for (const src of ['1/2^n', '1/n', '1/(n(n+1))', '(-1)^n/n', 'n/2^n', '1/(n^2+1)']) expect(S(src).steps.length).toBeGreaterThanOrEqual(2);
  });
});

describe('extrema, Newton, Riemann sums, equation solving', () => {
  const C = (src: string, lo: number, hi: number) => criticalPoints(P(src), lo, hi).map((p) => [Number(p.x.toFixed(4)) || 0, Number(p.y.toFixed(4)) || 0, p.kind]);
  test('critical points are classified by the sign change of f′', () => {
    expect(C('x^3-3x', -3, 3)).toEqual([[-1, 2, 'max'], [1, -2, 'min']]);
    expect(C('x^2-4x+1', 0, 5)).toEqual([[2, -3, 'min']]);
    expect(C('x^4', -1, 1)).toEqual([[0, 0, 'min']]);
    expect(C('x^3', -1, 1)).toEqual([[0, 0, 'inflection']]);
    expect(C('(x^2-1)^2', -2, 2)).toEqual([[-1, 0, 'min'], [0, 1, 'max'], [1, 0, 'min']]);
    expect(C('x e^x', -3, 1)).toEqual([[-1, -0.3679, 'min']]);
    expect(C('sin(x)', 0, 7)).toEqual([[1.5708, 1, 'max'], [4.7124, -1, 'min']]);
    expect(C('abs(x)', -1, 1)).toEqual([[0, 0, 'min']]);
  });
  test('poles, constants and bad intervals', () => {
    expect(C('1/x', -1, 1)).toEqual([]);
    expect(C('ln(abs(x))', -2, 2)).toEqual([]);
    expect(C('tan(x)', -1, 1)).toEqual([]);
    expect(C('5', 0, 1)).toEqual([[0.5, 5, 'flat']]);
    expect(C('x^2', 1, 0)).toEqual([]);
  });
  test('inflection points', () => {
    expect(inflectionPoints(P('x^3-3x'), -2, 2).map((p) => Number(p.x.toFixed(5)))).toEqual([0]);
    expect(inflectionPoints(P('sin(x)'), 1, 7).length).toBe(2);
    expect(inflectionPoints(P('x^2'), -2, 2)).toEqual([]);
  });
  test('Newton on x² − 2', () => {
    const r = newton(P('x^2-2'), 1);
    expect(r.converged).toBe(true);
    expect(r.root).toBeCloseTo(Math.SQRT2, 12);
    expect(r.iterations[0]).toEqual({ x: 1, fx: -1 });
    expect(r.iterations[1].x).toBe(1.5);
    expect(r.iterations[2].x).toBeCloseTo(17 / 12, 12);
    expect(Math.abs(r.iterations[r.iterations.length - 1].fx)).toBeLessThan(1e-12);
  });
  test('Newton failure modes', () => {
    expect(newton(P('x^2+1'), 0.5, 6).converged).toBe(false);
    expect(newton(P('x^2+1'), 0.5, 6).iterations.length).toBe(7);
    expect(newton(P('x^3-2x+2'), 0, 12).converged).toBe(false);
    expect(newton(P('x^2'), 0).converged).toBe(true);
    expect(newton(P('x^2-2'), 1, 2).iterations.length).toBe(3);
  });
  test('Riemann sums', () => {
    const f = P('x^2');
    expect(riemann(f, 0, 1, 5, 'left').value).toBeCloseTo(0.24, 12);
    expect(riemann(f, 0, 1, 5, 'right').value).toBeCloseTo(0.44, 12);
    expect(riemann(f, 0, 1, 5, 'mid').value).toBeCloseTo(0.33, 12);
    expect(riemann(f, 0, 1, 5, 'trap').value).toBeCloseTo(0.34, 12);
    const s = riemann(f, 0, 1, 5, 'simpson');
    expect(s.n).toBe(6);
    expect(s.value).toBeCloseTo(1 / 3, 12);
    expect(riemann(f, 0, 1, 4, 'simpson').n).toBe(4);
    expect(riemann(P('sin(x)'), 0, Math.PI, 1000, 'simpson').value).toBeCloseTo(2, 10);
    expect(riemann(f, 0, 1, 0, 'left').n).toBe(1);
  });
  test('solveEquation finds roots, tangential roots and ignores poles', () => {
    expect(solveEquation(P('x^2-2'), -3, 3).map((x) => Number(x.toFixed(9)))).toEqual([-1.414213562, 1.414213562]);
    expect(solveEquation(P('sin(x)'), 0, 10).length).toBe(4);
    expect(solveEquation(P('x^3-x'), -2, 2).map((x) => Number(x.toFixed(8)))).toEqual([-1, 0, 1]);
    expect(solveEquation(P('x^2'), -1, 1).map((x) => Number(x.toFixed(5)))).toEqual([0]);
    expect(solveEquation(P('1/x'), -1, 1)).toEqual([]);
    expect(solveEquation(P('tan(x)'), -1, 1).map((x) => Number(x.toFixed(8)))).toEqual([0]);
    expect(solveEquation(P('e^x+1'), -5, 5)).toEqual([]);
    expect(solveEquation(P('x'), 1, 0)).toEqual([]);
  });
});

describe('parametric and polar', () => {
  test('parametric slope', () => {
    const r = parametricSlope(P('t^2', ['t']), P('t^3', ['t']));
    expect(r.text).toBe('3t/2');
    expect(r.d2Text).toBe('3/(4t)');
    expect(r.steps.length).toBe(4);
    const c = parametricSlope(P('cos(t)', ['t']), P('sin(t)', ['t']));
    expect(c.text).toBe('−cos(t)/sin(t)');
    expect(c.d2Text).toBe('−1/sin(t)³');
    const v = parametricSlope(P('3', ['t']), P('t', ['t']));
    expect(v.slope).toBeNull();
    expect(v.text).toBe('undefined');
  });
  test('arc length and polar area', () => {
    expect(arcLengthApprox(P('cos(t)', ['t']), P('sin(t)', ['t']), 0, 2 * Math.PI)).toBeCloseTo(2 * Math.PI, 8);
    expect(arcLengthApprox(P('t', ['t']), P('t', ['t']), 0, 1)).toBeCloseTo(Math.SQRT2, 10);
    expect(polarArea(P('1+cos(t)', ['t']), 0, 2 * Math.PI)).toBeCloseTo((3 * Math.PI) / 2, 8);
    expect(polarArea(P('2', ['t']), 0, Math.PI)).toBeCloseTo(2 * Math.PI, 10);
  });
});

describe('robustness', () => {
  test('garbage input never throws anywhere in the engine', () => {
    const rand = rng(99);
    const alphabet = 'x123+-*/^()sinco ln!|.e,πt²√';
    for (let k = 0; k < 400; k++) {
      let s = '';
      const len = Math.floor(rand() * 18);
      for (let i = 0; i < len; i++) s += alphabet[Math.floor(rand() * alphabet.length)];
      let e: Expr | null = null;
      expect(() => { e = parseExpr(s); }).not.toThrow();
      if (e) {
        const ex = e as Expr;
        expect(() => { formatExpr(ex); simplify(ex); evalExpr(ex, { x: 1.5 }); }).not.toThrow();
      }
    }
  });
  test('huge exponents and sizes do not hang or throw', () => {
    const t0 = Date.now();
    const e = P('9^999999999 + x');
    expect(() => simplify(e)).not.toThrow();
    expect(() => differentiate(P('(x+1)^1000'))).not.toThrow();
    expect(() => integrate(P('(x+1)^30'))).not.toThrow();
    expect(() => limit(P('x^999999'), 'inf')).not.toThrow();
    expect(Date.now() - t0).toBeLessThan(3000);
  });
  test('0^-1 and 0^0 do not throw', () => {
    expect(() => simplify(P('0^(-1)'))).not.toThrow();
    expect(() => simplify(P('0^0'))).not.toThrow();
    expect(Number.isNaN(evalExpr(P('0^(-1)')))).toBe(true);
  });
});
