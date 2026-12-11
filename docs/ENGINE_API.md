# Engine API contract (src/engine/**)

Pure TypeScript. No imports from react, react-native, expo, zustand, i18next (eslint enforces this). Exact arithmetic on `bigint`. Everything here is deterministic and locale-free except through an explicit `NumberSyntax`.

**Already written by the lead, do not edit:** `rat.ts` (class `Rat`, `gcd`, `lcm`) and `decimal.ts` (`expandDecimal`, `toFixed`). Read them first.

Golden tests live in `__tests__/engine-golden.test.ts` (lead-owned, must pass unchanged). Each module also gets its own tests next to it in `src/engine/__tests__/`.

## Core (agent A) — files `value.ts numberSyntax.ts parse.ts format.ts index.ts`

```ts
// value.ts
export type Value =
  | { kind: 'rat'; r: Rat }
  | { kind: 'surd'; coef: Rat; radicand: bigint }   // coef·√radicand, radicand squarefree > 1, coef ≠ 0
  | { kind: 'pi'; coef: Rat }                        // coef·π, coef ≠ 0
  | { kind: 'approx'; x: number };                   // finite only
export type CalcErrorCode = 'empty' | 'syntax' | 'unbalanced' | 'divByZero' | 'domain' | 'overflow' | 'unknownFunction';
export type CalcResult = { ok: true; value: Value } | { ok: false; code: CalcErrorCode; pos?: number };
export const toApprox: (v: Value) => number;
export const toRat: (v: Value) => Rat | null;       // null unless kind 'rat'

// numberSyntax.ts  (static data, NO runtime Intl; generate once with scripts/gen-number-syntax.mjs from Node's Intl and freeze)
export interface NumberSyntax { decimal: string; group: string; pattern: '3' | '3;2'; minGrouping: number; digits: readonly string[] /* 10 glyphs */ }
export const EN: NumberSyntax;                       // '.' ',' '3' 1, Latin digits
export const NATIVE_DIGITS: Record<string, readonly string[]>;  // 'ar-eg' Arabic-Indic, 'fa', 'bn', 'hi'(Devanagari), 'mr'
export function resolveNumberSyntax(language: string, region?: string, opts?: { nativeDigits?: boolean }): NumberSyntax; // 'pt','BR' → ',' '.'  ; falls back language → EN
// Required data (decimal / group / pattern / minGrouping): en-US,GB,AU,CA . , 3 1 · en-IN . , 3;2 · en-ZA , NBSP · fr-FR , U+202F · fr-CA , NBSP · fr-CH , U+202F ·
// de-DE , . · de-AT , NBSP · de-CH . ' · es-ES , . min2 · es-MX . , · pt-BR , . · pt-PT , NBSP min2 · it , . · nl , . · sv , NBSP · da , . · nb/no , NBSP · fi , NBSP · pl , NBSP min2 ·
// cs , NBSP · sk , NBSP · hu , NBSP · ro , . · bg , NBSP min2 · hr , . · el , . · tr , . · ru , NBSP · uk , NBSP · id , . · vi , . · ms . , · th . , · ja . , · ko . , · zh . , ·
// hi . , 3;2 · bn . , 3;2 · he . , · ar . , · ca , . min2 · sl , .   (verify every entry against Node Intl in the generator and assert equality in a test)

// parse.ts
export interface CalcOptions { syntax?: NumberSyntax /* default EN */; angle?: 'deg' | 'rad' /* default 'deg' */ }
export function calculate(input: string, opts?: CalcOptions): CalcResult;

// format.ts
export interface DecimalForm { lead: string; repeat: string; ellipsis: boolean; approx: boolean }
  // lead = sign + integer part (grouped) + decimal mark + non-repeating digits, all localised; repeat = repeating block (draw a bar over it); ellipsis true when cut short; approx true for kind 'approx'
export type ExactForm =
  | { type: 'integer'; text: string }
  | { type: 'fraction'; negative: boolean; num: string; den: string }
  | { type: 'mixed'; negative: boolean; whole: string; num: string; den: string }
  | { type: 'surd'; negative: boolean; coef: { num: string; den: string } | null; radicand: string }  // coef null = 1
  | { type: 'pi'; negative: boolean; coef: { num: string; den: string } | null }
  | { type: 'approx'; text: string };
export interface Formatted { exact: ExactForm; decimal: DecimalForm; plain: string /* copy text, e.g. "7/12" or "-1,5" */ }
export function formatValue(v: Value, syntax?: NumberSyntax, opts?: { maxDecimals?: number /* default 12 */; mixed?: boolean /* default false: improper fractions */ }): Formatted;
export function formatInteger(n: bigint, syntax?: NumberSyntax): string;   // grouping per pattern/minGrouping, native digits
export function formatRatDecimal(r: Rat, places: number, syntax?: NumberSyntax): string;
export function parseNumber(text: string, syntax?: NumberSyntax): Rat | null;  // lenient: see rules
```

Tokenizer/parse rules:
- Operators `+ - − – × * · x(between operands) ÷ / :` ; `^` ; postfix `!` and `%` ; parentheses `( )`; implicit multiplication (`2(3+4)`, `2π`, `3sqrt(4)`, `(1+1)(2+2)`) .
- Unicode fractions `½ ⅓ ⅔ ¼ ¾ ⅛ ⅜ ⅝ ⅞ ⅕ ⅖ ⅗ ⅘ ⅙ ⅚`; `1½` = 1 + 1/2; **a space-separated mixed number** `1 1/2` (integer, space, integer/integer, nothing else adjacent) = 3/2.
- Numbers use `syntax.decimal`; grouping chars accepted (`syntax.group`, any space, NBSP, U+202F, `'`, `’`). Native digit glyphs are mapped to 0-9. A foreign `.`/`,`: treat as the decimal mark when it appears once with 1–2 or ≥4 digits after it, as a group otherwise (so `1.5` in de = 1,5 and `1.234` in de = 1234; `1,5` in en = 1.5, `1,234` in en = 1234).
- Constants `π pi e`; functions `sqrt cbrt abs floor ceil round sin cos tan asin acos atan ln log exp gcd lcm min max mod` (`mod` also infix, mathematical modulo: `-7 mod 3 = 2`); `√` prefix = sqrt.
- Percent: `a + b%` = a + a·b/100, `a - b%` likewise, `a × b%` = a·b/100, `a ÷ b%`= a/(b/100), a lone `b%` = b/100. Chain left to right.
- Exactness: rat∘rat exact; `√` of a rational is exact when a perfect square else a surd (`sqrt(8)` = 2√2); same-radicand surds add; surd·surd same radicand = rat; rat·π and π·rat stay `pi`; π/π = 1; anything else → approx. `x^(p/q)`: exact only when q=2 (via sqrt) else approx; integer exponents exact (|exp| ≤ 10 000, else overflow); `n!` exact for 0 ≤ n ≤ 1000 else overflow/domain.
- sin/cos/tan in degree mode are exact for multiples of 30° and 45° (rat or surd), `log(10^k)` exact, results otherwise approx. NaN/Infinity never escape: divByZero or domain.

## Domain (agent B) — files `units.ts cooking.ts length.ts money.ts school.ts lab.ts` (+ `index.ts` re-exports, lead merges)

```ts
// units.ts
export type Dimension = 'volume' | 'mass' | 'length' | 'temperature';
export interface RegionProfile { id: string; cupMl: Rat; tbspMl: Rat; tspMl: Rat; pintMl: Rat; system: 'metric' | 'us' | 'imperial' }
export const REGIONS: Record<'us'|'uk'|'au'|'nz'|'ca'|'metric'|'jp', RegionProfile>;
  // ml: us cup 236.588, tbsp 14.787, tsp 4.929, pint 473.176 · uk cup 250 (metric), tbsp 15, tsp 5, pint 568.261 · au cup 250, tbsp 20, tsp 5, pint 570 ·
  // nz 250/15/5 · ca 250/15/5 · metric (EU etc.) 250/15/5 · jp cup 200, tbsp 15, tsp 5   (exact Rats from decimal strings)
export function regionFor(language: string, region?: string): RegionProfile;   // en-US→us, en-GB→uk, en-AU→au, en-NZ→nz, en-CA/fr-CA→ca, ja→jp, en-IN & others→metric
export const UNIT_IDS: readonly string[];  // 'ml','l','dl','cl','tsp','tbsp','cup','floz','pint','quart','gallon','g','kg','mg','oz','lb','mm','cm','m','km','in','ft','yd','mi','c','f'
export function convert(q: Rat, from: string, to: string, profile?: RegionProfile): Rat;   // throws RangeError on dimension mismatch/unknown unit; temperature c↔f exact; inch=25.4mm, oz=28.349523125 g, lb=453.59237 g, US floz=29.5735295625 ml

// cooking.ts
export interface IngredientLine { raw: string; qty: Rat | null; qtyMax: Rat | null; unit: string | null; name: string }
export function parseIngredientLine(line: string, syntax?: NumberSyntax): IngredientLine;
  // "1 1/2 cups flour", "½ tsp salt", "2-3 tbsp oil", "250 g butter", "1,5 EL Zucker" (syntax decimal ','), "3 eggs" (unit null), "a pinch of salt" (qty null)
  // unit aliases: English + common abbreviations; also de EL/TL, fr c. à s./c. à c., es cda/cdta, pt colher de sopa/xícara, it cucchiaio/tazza, nl el/tl, sv msk/tsk (lowercase, accents folded; unreviewed)
export function scaleLine(l: IngredientLine, factor: Rat): IngredientLine;
export interface KitchenFraction { whole: bigint; num: bigint; den: bigint; exact: boolean; value: Rat; error: Rat }
export function toKitchenFraction(q: Rat, opts?: { dens?: readonly number[] /* default [2,3,4,8] */ }): KitchenFraction; // nearest allowed denominators; exact when representable
export const DENSITIES: Record<string, { gPerCup: Rat /* per US cup 236.588 ml */; aliases: string[] }>; // ≥ 40 common ingredients (flour 120, sugar 200, brown sugar 213, powdered sugar 120, butter 227, honey 340, milk 245, water 237, oil 218, rice 185, oats 90, cocoa 85, salt 288, …)
export function convertIngredient(q: Rat, from: string, to: string, ingredient: string, profile?: RegionProfile): Rat | null; // volume↔mass via density; null if unknown ingredient

// length.ts   (Build)
export function parseLength(text: string, syntax?: NumberSyntax): Rat | null;  // → total INCHES. "5' 3 1/2\"", "5ft 3-1/2in", "63.5in", "3 1/2\"", "7-3/8", "1.5m", "150cm", "12mm", "3/8\""  (bare numbers = inches)
export interface FeetInches { negative: boolean; feet: bigint; inches: bigint; num: bigint; den: bigint; exact: boolean; error: Rat /* shown − exact, in inches */ }
export function formatFeetInches(inches: Rat, precision?: 2 | 4 | 8 | 16 | 32 | 64): FeetInches;   // default 16; rounds to nearest 1/precision, ties away from zero
export function splitLength(total: Rat, parts: number): Rat;
export function inchesToMm(inches: Rat): Rat; export function mmToInches(mm: Rat): Rat;

// money.ts
export function roundMinor(r: Rat, digits?: number /* default 2 */, mode?: 'half-up' | 'half-even'): Rat;
export function tipSplit(o: { bill: Rat; tipPct: Rat; people: number; roundTotalUp?: boolean }): { tip: Rat; total: Rat; shares: Rat[] }; // shares sum EXACTLY to total (cents distributed: first shares get +0.01)
export function discount(price: Rat, pct: Rat, taxPct?: Rat): { discounted: Rat; saved: Rat; final: Rat };
export function percentOf(pct: Rat, base: Rat): Rat; export function percentChange(from: Rat, to: Rat): Rat | null;
export function markup(cost: Rat, pct: Rat): Rat; export function margin(price: Rat, cost: Rat): Rat | null;

// school.ts
export interface Frac { num: bigint; den: bigint }   // NOT reduced
export type FracStep =
  | { kind: 'lcd'; dens: [bigint, bigint]; lcd: bigint }
  | { kind: 'convert'; from: Frac; to: Frac; factor: bigint }
  | { kind: 'flip'; from: Frac; to: Frac }
  | { kind: 'combine'; op: '+' | '-' | '×' | '÷'; left: Frac; right: Frac; result: Frac }
  | { kind: 'simplify'; from: Frac; gcd: bigint; to: Frac }
  | { kind: 'mixed'; whole: bigint; num: bigint; den: bigint };
export function fractionSteps(a: Frac, op: '+' | '-' | '×' | '÷', b: Frac): { result: Rat; steps: FracStep[] };  // den 0 throws; omit no-op steps
export function repeatingToFraction(int: string, frac: string, repeat: string): { result: Rat; steps: string[] /* keys: 'x', 'tenPowers', 'subtract', 'solve', 'simplify' — structured, UI localises */ };
export function toMixed(r: Rat): { negative: boolean; whole: bigint; num: bigint; den: bigint };
export function compareFractions(a: Rat, b: Rat): -1 | 0 | 1;

// lab.ts   (Pro)
export interface Poly { coeffs: Rat[] /* index = power, trailing zeros trimmed */ }
export function parsePoly(text: string): Poly | null;      // "3x^2 - x/2 + 5", "x^3", "-x", "(1/2)x^2", "2x² + 1" (superscripts ok), variable x only
export function derivative(p: Poly): Poly; export function antiderivative(p: Poly): Poly;   // no +C
export function evalPoly(p: Poly, x: Rat): Rat; export function definiteIntegral(p: Poly, a: Rat, b: Rat): Rat;
export function tangentLine(p: Poly, x0: Rat): { slope: Rat; intercept: Rat };
export function formatPoly(p: Poly, opts?: { superscripts?: boolean /* default true */ }): string;  // "3x² − x/2 + 5"; "0" for zero
export function piDigits(n: number): string;   // "3" + "." + n decimals, correct (bigint Machin), n ≤ 5000
export function eDigits(n: number): string; export function sqrtDigits(n: bigint | Rat, decimals: number): string;
export function continuedFraction(r: Rat, maxTerms?: number): bigint[];
export function primeFactors(n: bigint): { p: bigint; e: number }[];   // n ≥ 2, trial division + Pollard-rho, n < 2^63 fast
export function modPow(b: bigint, e: bigint, m: bigint): bigint; export function modInv(a: bigint, m: bigint): bigint | null;
export type Matrix = Rat[][];   // n×n or n×m, up to 6×6
export function matMul(a: Matrix, b: Matrix): Matrix; export function matAdd(a: Matrix, b: Matrix): Matrix; export function transpose(a: Matrix): Matrix;
export function det(a: Matrix): Rat; export function inverse(a: Matrix): Matrix | null; export function rank(a: Matrix): number;
```

Rules for agents: touch only your own files and tests; do not edit package.json, app.json, config, `rat.ts`, `decimal.ts` or the golden test; no network; do not commit. Run `npx jest src/engine __tests__/engine-golden.test.ts` and `npx tsc --noEmit` until green. Keep each file readable; comment only non-obvious maths.
