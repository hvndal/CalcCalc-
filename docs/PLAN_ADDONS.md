# calcCalc add-ons plan: the Swiss knife of maths

Status: plan agreed in outline with the owner on 2026-12-07. Phase 1 is being built. Phases 2 and 3 wait for the owner's go-ahead after Phase 1.

The owner's brief was written for a Swift/SwiftUI app. This repo is Expo SDK 58 + TypeScript, so the brief is **translated**, not adopted literally. Everything the brief asks for is kept; only the names change.

## 1. Translation table

| Brief says | In this repo |
|---|---|
| Swift 6 / SwiftUI | Expo SDK 58, React Native, TypeScript (unchanged) |
| `/Core/MathEngine` (UI-free) | `src/engine` (already UI-free; lint forbids React imports there) |
| `/Modules/<Name>` | `src/modules/<name>/` (logic + components) and one route file `app/<name>.tsx` |
| `cook` / `solve` / `build` | the existing Cooking / Calculator / Build screens (plus Money, School, Lab) |
| Braun/Swiss grid tokens | the existing zine tokens in `src/design/tokens.ts` (pink, cream, mint, one blue accent, hard shadows). No new look. |
| `AVSpeechSynthesizer` | `expo-speech` (it wraps the same iOS synthesizer; works offline) |
| PDF export | `expo-print` + `expo-sharing` |
| App Intents in Swift | `expo-app-intents` (alpha in SDK 58): intents are declared in Swift files under `app-intents/`, results are dispatched to JS |
| `AppRoute` enum | `ModuleId` union + registry in `src/modules/registry.ts`; expo-router does the navigation |

## 2. Guardrails (from the brief, as they apply here)

1. **Zero regressions.** Existing screens, the engine and their tests are not rewritten. All 385 existing tests stay green; new code adds tests.
2. **Additive only.** Each add-on lives in `src/modules/<name>/` + `app/<name>.tsx`. Deleting a module folder, its route file and its registry line must leave the app compiling.
3. **One headless engine.** New maths goes in new files under `src/engine/` (pure TypeScript, exact where possible). Screens never do maths themselves.
4. **Design lock.** Reuse `Card`, `Key`, `Pill`, `Text`, `Screen`. No chat boxes, no dashboards, no generated prose. The app stays deterministic and offline.
5. **Not a treatment.** Store text and UI say "numeracy assist" or "dyscalculia-friendly". Never "treats", "diagnoses" or "therapy".

## 3. Audit: what is left untouched, what is new

**Untouched (behaviour):** `src/engine/{rat,decimal,value,ops,parse,format,numberSyntax,units,cooking,length,money,school,lab}.ts`, `app/{build,money,school,lab,paywall,onboarding}.tsx`, `src/entitlements/*`, `src/i18n/*` (only new keys are added).

**Touched lightly (additive edits only):**
- `app/_layout.tsx`: mount the Assist provider.
- `src/ui/Screen.tsx`: header gains the module switcher pill and the Assist quick toggle.
- `src/ui/Key.tsx`, `src/ui/Fraction.tsx`: optional sub-label and magnitude bar, off by default.
- `src/state/settings.ts`: new fields with defaults under the same persist key (old saved settings still load).
- `app/calculator.tsx`, `app/cooking.tsx`, `app/index.tsx`: the three promise fixes in section 7 and the "Study" group on home.
- `src/engine/parse.ts`: at most an optional trace callback for the precedence breakdown; golden tests unchanged.

**New:**
```
src/modules/registry.ts            ModuleId, groups, titles, examples
src/modules/switcher/              ModuleSwitcher (top-bar pill + sheet), HowItWorks (?) sheet
src/modules/fractions/             Fractions & Ratios        -> app/fractions.tsx
src/modules/assist/                Numeracy Assist layer (provider, cues, speech, tints)
src/modules/discrete/              Truth tables, argument checker, mod, gcd, sets -> app/discrete.tsx
src/modules/calc101|102|103/       College classics           -> app/calc101.tsx ...
src/modules/homeschool/            Exam-safe lock, proof-of-work log, PDF export
src/modules/intents/               JS side of Siri intents
app-intents/                       Swift intent declarations (expo-app-intents)
src/engine/ratio.ts                exact ratios and proportional scaling
src/engine/explain.ts              order-of-operations breakdown
src/engine/logic.ts                propositional logic, truth tables, inference rules
src/engine/discrete.ts             mod, Euclid steps, sets
src/engine/symbolic.ts             expression tree, derivative rules, simplifier (Phase 2)
```

## 4. Navigation wiring

```ts
// src/modules/registry.ts
export type ModuleId =
  | 'cooking' | 'calculator' | 'build' | 'fractions' | 'money' | 'school'   // Everyday
  | 'calc101' | 'calc102' | 'calc103' | 'discrete' | 'lab';                   // Study & Classics
export type ModuleGroup = 'everyday' | 'study';
export interface ModuleDef {
  id: ModuleId; group: ModuleGroup; route: `/${string}`;
  titleKey: string; blurbKey: string;
  examples: [string, string, string];   // i18n keys of 3 tappable examples for the "?" sheet
  strip?: string[];                      // secondary symbol strip for this module
  pro?: boolean;
}
export const MODULES: readonly ModuleDef[];
```

- The existing root (`app/index.tsx`, the toolbox grid) stays the launch screen and keeps its state. It gains a second group heading, "study & classics".
- `Screen` (the shared header) shows a **module pill** with the current module's name. Tapping it opens a sheet listing both groups; choosing one calls `router.replace(route)`. Only one workspace is on screen at a time.
- Next to the pill: a **"?" button** that opens the "how this mode works" sheet with the module's three examples. Tapping an example fills the screen with it.
- Each module that has a keypad gets only its own **secondary symbol strip** (`a/b  a:b  scale` in Fractions; `∧ ∨ ¬ → ↔ mod` in Discrete; `d/dx  lim  ∫` in Calc 101–102; `∂ ∇ ·  ×` in Calc 103). Keys from other modules never appear.
- Deep links (`calccalc://discrete`) come for free from expo-router and are what Siri intents open.

## 5. Phases

### Phase 1: architecture, switcher, Fractions & Ratios, Numeracy Assist, promise fixes
1. `registry.ts`, module pill, "?" sheet, home "study" group (entries for unbuilt modules are hidden until they exist).
2. **Fractions & Ratios** (`src/engine/ratio.ts`, `app/fractions.tsx`):
   - exact-lock output: reduced fraction, mixed number, simplified `a:b` (and `a:b:c`);
   - swipe or tap a row to peek at the decimal without losing the exact form;
   - ratio scaler strip: lock a ratio such as `3:5`, edit either side or the total, the rest recalculates exactly as you type.
3. **Numeracy Assist** (`src/modules/assist/`), an opt-in toggle in Settings with a quick toggle in the top bar while it is on. It changes rendering and feedback only, never the engine:
   - place-value grouping and optional colour bands for ones/tens/hundreds/thousands (colour is never the only cue: bands also alternate weight);
   - a small bar next to every exact fraction showing how big it is;
   - plain-language sub-labels under operator keys (`+` plus, `×` times, `÷` divide, `a:b` ratio);
   - spoken readback of keys, the whole expression and the answer, offline, in natural phrasing (see 6.1);
   - high-legibility numerals (wider spacing, clearer 1/7, 6/9, 3/8, slashed zero) and low-glare tints (warm cream, muted sage, soft slate), all contrast-checked by `scripts/contrast.mjs`;
   - one-tap **show precedence**: tap an evaluated line to see the order-of-operations steps (`src/engine/explain.ts`).
4. **Promise fixes** (section 7).

Stop here and wait for the owner.

### Phase 2: Discrete Maths, then Calc 101–103
- **Discrete** (cheap, exact, and the owner's own pain point):
  - truth table builder with live tautology / contradiction / contingent verdict;
  - **argument checker in real time**: type premises and a conclusion; it says valid or invalid as you type, shows the counterexample row when invalid, and names the rule when the step matches one (modus ponens, modus tollens, hypothetical syllogism, disjunctive syllogism, addition, simplification, conjunction, resolution);
  - `a mod n`, modular power and inverse, GCD with Euclid's steps, set operations `∪ ∩ \`.
- **Calc 101:** symbolic derivative with the rule named at each step (power, product, quotient, chain), limit check, and a step checker that tests whether two lines are equal.
- **Calc 102:** indefinite/definite integral set-up (exact for polynomials and a fixed table of standard forms), disk/washer/shell cross-section drawing, series convergence checklist.
- **Calc 103:** partial derivative with "hold x / hold y", gradient readout, dot/cross product scratchpad.

### Phase 3: Homeschool Mode and Siri
- **Homeschool mode:** exam-safe lock badge (the app is already offline and prose-free; the badge states it), timestamped step log per problem, single-page PDF export.
- **Siri App Intents** (`expo-app-intents`): `SimplifyFractionOrRatioIntent`, `EvaluateClassicMathIntent`, `StartOralDrillIntent`; recent tape entries exposed as entities.
- Oral drills (hands-free fraction, derivative and mod practice).

## 6. Three conflicts in the brief, and how they are resolved

### 6.1 ElevenLabs vs "100% offline"
A cloud voice cannot read back numbers the user just typed while offline. So:
- **All dynamic readback uses the on-device voice** (`expo-speech`), with the app language set and numbers passed in a form the system voice reads naturally ("one thousand two hundred thirty-four point five six").
- **ElevenLabs is used only for a small fixed set of pre-recorded clips** bundled in the app (oral-drill prompts, "correct", "try again", module names), English first.
- Generating clips spends the owner's ElevenLabs credits, and the plan's licence must allow bundling in a paid app. Nothing is generated until the owner says go.

### 6.2 Siri "calls the same engine"
The engine is TypeScript; a Siri intent runs in Swift and may run while the app is closed. So:
- `SimplifyFractionOrRatioIntent` computes in Swift (a 20-line exact reducer, checked against the same test vectors as `src/engine/ratio.ts`) and speaks the result without opening the app.
- The other two intents open the app on the right module with the expression filled in, and the TypeScript engine evaluates it.
- This needs a native build (EAS) and cannot be built or tested in this environment. `expo-app-intents` is alpha.

### 6.3 Breadth
The four-way review recommended narrowing the product. The owner has chosen breadth ("Swiss knife of maths") with dyscalculia support as the heart of it. This plan follows the owner. The switcher and one-workspace-at-a-time rule are what keep breadth from becoming clutter.

## 7. Promise fixes folded into Phase 1
- Cooking says "cups to grams" on the home tile and in a store screenshot, but the screen cannot do it. Add a grams toggle using the engine's existing density table.
- The calculator hides the repeating-decimal bar the engine already computes and shows "≈" even for exact decimals. Show the bar; use "=" when exact.
- "AC" reads as "A0" and "( )" as "{}" in the pixel font. Use the typewriter face for those two keys.

## 8. Honest limits
- **Calc 101–103 as written is the expensive part.** Today's engine differentiates polynomials only. Chain/product/quotient rules need a small symbolic layer (`src/engine/symbolic.ts`). It will cover elementary functions (powers, exp, log, sin, cos, tan and compositions). Integration is table-based, not general. "Flag invalid jumps" means: the app checks whether two lines are equal (symbolically where it can, numerically at test points otherwise) and labels a numeric-only check as such. It is not a proof.
- **The "real-time proof checker" is exact for propositional logic** (truth-table validity, up to 8 variables). Predicate logic (∀, ∃) is out of scope.
- **Speech, haptics and Siri cannot be verified here** (no device, headless browser). They get unit tests on the text that would be spoken and need a device check.
- **Translations:** every new string breaks the 40-language check. English is written first; other languages are batch-translated at the end of each phase, machine-written and unreviewed as before.
- **Store pack is now stale** (338 screenshots, 50 listings). It is regenerated once after Phase 3, not per phase. Keywords stay within 100 bytes per locale.

## 9. Decisions (owner delegated these on 2026-12-07)

1. **What is paid.** Everything in the Everyday group stays free: Calculator, Cooking, Build, Money, School, Fractions & Ratios, plus Numeracy Assist, all languages and the Homeschool lock. **Pro is a one-time unlock** (target $9.99, no subscription) for the Study & Classics group (Calc 1, Calc 2, Calc 3, Discrete, Lab), PDF export and extra colour themes. Each Study module shows its first worked example free so people can see what they are buying. Reasons: the base tools are what bring installs and good reviews; subscription resentment is the top complaint in this category; the review found one-time pricing is what comparable apps charge. This replaces the $3.99/month and $24.99/year products: the purchases adapter, paywall and store text change in Phase 2.
2. **ElevenLabs is used for sounds only, for now.** Seven UI and notification clips are in `assets/sounds/` (key, equals, error, toggle, correct, try again, reminder). Sounds are off by default, follow the silent switch and get a Settings toggle. Spoken readback uses the on-device voice. No ElevenLabs voice clips yet.
3. **Device build: yes, one simulator build at the end of Phase 1.** A simulator build needs no Apple signing and lets the app be checked on a real iOS runtime (fonts, speech, layout, purchase mock). It creates the project on the owner's Expo account and uses one build from the plan's quota. A signed device build and Siri wait for the real bundle id and Apple account.

## 10. Onboarding, language and "what is this?" (added to Phase 1)

The owner's rule: nobody should be confused about what a mode does, and everyone should be able to use it.

- **Onboarding is three screens, each skippable:**
  1. Language: the device language is preselected and shown in its own name with a "change" button; the full list is searchable. One tap continues.
  2. "What do you need help with?" with plain chips: cooking, building and DIY, money, school fractions, college maths, "numbers are hard for me". The choice reorders the home screen; the last chip turns on Numeracy Assist. Several can be chosen.
  3. A live example from the first chosen tool, already filled in, with one hint. No tutorial text.
- **Every module says what it does in one plain line** on its tile, in the switcher and at the top of its screen, and has three tappable examples behind "?".
- **Names people already know.** Study modules are titled the way courses are: "Calc 1 · limits & derivatives", "Calc 2 · integrals & series", "Calc 3 · multivariable", "Discrete · logic, proofs, mod". The registry carries search keywords for each module (for example Calc 1: calculus 1, calc I, AP calculus AB, differentiation, slope, tangent, limit; Discrete: logic, truth table, modus ponens, proof, mod, gcd, sets). The switcher and home have a search box that matches these, so typing "derivative" or "modus ponens" finds the right place.
- **Accessibility baseline for every new screen:** VoiceOver labels and hints, 44 pt targets, Dynamic Type without clipping, colour never the only cue, Reduce Motion respected, right-to-left layouts, and Numeracy Assist available from the top bar.
- **Store keywords** follow the same vocabulary (course names and plain words), within Apple's 100-byte limit per language. They are rewritten with the store pack after Phase 3.
