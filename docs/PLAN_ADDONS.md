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
3. **Numeracy Assist** (`src/modules/assist/`), an opt-in toggle in Settings with a quick toggle in the top bar while it is on. It changes rendering and feedback only, never the engine. The full design, including the task index and the "why is this here" layer, is in section 11:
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

### Owner's answers, 2026-12-11

- **Languages.** Ship Latin-script languages, plus non-Latin ones only where people pay and want it: Japanese, Korean, Chinese (both), Hebrew. Dropped: Hindi (people there use English; a Hindi phone now gets English (India)), Russian, Ukrainian, Bulgarian, Greek, Thai, Arabic. Arabic was the one judgement call (Gulf stores do pay); it is out because non-Latin is opt-in under this rule. 33 in-app languages, 34 store listings.
- **Money.** $1,000 to $2,000 a year is plenty. So: one simple unlock, no new paywall surfaces, no growth machinery.
- **Details are delegated.** "It should just make sense." Logic stays in Pro with the first example free.
- **Translation waits until the wording stops changing.** Each kept language lacks about 300 strings; this blocks release, not building. When it is done, regional files (es-MX, fr-CA, pt-PT, en-*) should hold only their differences and fall back to their parent.

## 10. Onboarding, language and "what is this?" (added to Phase 1)

The owner's rule: nobody should be confused about what a mode does, and everyone should be able to use it.

- **First launch (revised 2026-12-07, built):** the logo holds about 3 seconds on the very first launch only (tap to skip), then three questions, one per screen, each skippable, then a summary.
  1. Who is it for: me, my child, my students.
  2. Age or grade, as a band (primary, middle, high school, college, adult). Never a birth date.
  3. Purpose, pick any: everyday sums, school homework, college courses, teaching at home. Below it, one separate switch: "numbers are hard for me". It is a switch and not a type, so it combines with any of the above.
  4. "Your setup": what Home will show, whether the calm view is on, the language with a change link.
  The language is the device language, shown as a small "change" link on every question rather than its own screen.
- **The answers only choose what Home shows first** (up to four tools, or four plain-words tasks when the switch is on). Every tool stays under "all tools". Logic: `src/features/profile.ts`.
- **The answers stay on the phone.** They are stored in local settings only and must never be copied into purchase or analytics attributes, or the "no data collected" store label stops being true.
- **Every module says what it does in one plain line** on its tile, in the switcher and at the top of its screen, and has three tappable examples behind "?".
- **Names people already know.** Study modules are titled the way courses are: "Calc 1 · limits & derivatives", "Calc 2 · integrals & series", "Calc 3 · multivariable", "Discrete · logic, proofs, mod". The registry carries search keywords for each module (for example Calc 1: calculus 1, calc I, AP calculus AB, differentiation, slope, tangent, limit; Discrete: logic, truth table, modus ponens, proof, mod, gcd, sets). The switcher and home have a search box that matches these, so typing "derivative" or "modus ponens" finds the right place.
- **Accessibility baseline for every new screen:** VoiceOver labels and hints, 44 pt targets, Dynamic Type without clipping, colour never the only cue, Reduce Motion respected, right-to-left layouts, and Numeracy Assist available from the top bar.
- **Store keywords** follow the same vocabulary (course names and plain words), within Apple's 100-byte limit per language. They are rewritten with the store pack after Phase 3.

## 11. Numeracy Assist in full: dyscalculia-friendly from basic to advanced (added 2026-12-07)

The owner has dyscalculia and asked for support that actually helps, from basic to advanced, that takes the fear out, that says why each thing is there, and that does not disturb the normal tools. This section replaces the short list in Phase 1 item 3.

### 11.1 What it is and is not
- **A layer over the same tools, not a course.** No lessons, levels, quizzes, streaks or scores. The calculator, the recipes and (later) the logic checker are the same; Assist changes how they are shown and explained.
- **Not a diagnosis and not a treatment.** Wording everywhere is "Numeracy Assist" and "dyscalculia-friendly". Never "treats", "improves" or "therapy" (see 11.8).
- **Free, everywhere.** Assist works inside paid modules as well. Only the modules themselves are paid.

### 11.2 Three views of everything: picture, words, symbol
The same idea at every level. The user chooses which view is in front; the other two are one tap away.

| Level | Picture | Words | Symbol |
|---|---|---|---|
| Numbers | position on a number line; place-value bands | spoken and written out ("one thousand two hundred") | `1,200` |
| Operations | times as rows of dots or an area; divide as sharing (small numbers only) | key sub-labels: plus, times, divide | `+ × ÷` |
| Order of operations | the line folds up one step at a time | "times before plus, because..." | `2 + 3 × 4` |
| Fractions, ratios | bar showing how big; two bars side by side to compare | "three quarters", "three to five" | `3/4`, `3:5` |
| Percent, money | bar of one hundred squares | "ten percent is one tenth" | `10%` |
| Logic (Phase 2) | truth-table row lit up | "if it rains then the street is wet" using the user's own sentences for p and q | `p → q` |
| Calculus (Phase 2) | curve with the tangent drawn | rule named per step: "power rule: bring the power down" | `d/dx x³ = 3x²` |

### 11.3 "Why is this here?"
- **Long-press any key or symbol** for a small card with three lines: what it is called, what it does in plain words, when you would use it. One worked example underneath that fills the screen when tapped.
- **Every step in "show precedence" has a "why this first" line**, looked up by the step's rule id (`brackets`, `power`, `times-divide`, `plus-minus`, `left-to-right`). The engine returns ids only; the words live in the i18n files.
- **Every module has "why does this exist"** as the first line of its "?" sheet (for example Discrete: "to check whether an argument really follows").

### 11.4 Calm rules (taking the fear out)
- No timers and no countdowns anywhere. No scores, streaks or percent-correct.
- No red, no buzzer. An unfinished line is described, not marked wrong: "a bracket is still open here", with the place underlined.
- With Assist on, `error.mp3` and `tryagain.mp3` are never played. Phase 3 oral drills use neutral wording ("here is the working") rather than correct / try again.
- Nothing disappears: the tape keeps every line, undo is always there, and "where was I" pins the last line.
- The user sets the pace: steps advance on tap, never on their own.

### 11.5 Help for the things that go wrong in practice
- **Ballpark line.** Next to the exact answer, a rounded "about 400" and a dot on a number line, so an answer that is ten times too big is visible at a glance.
- **Copy check.** If a typed number has the same digits as a number already on the tape but in a different order (1,243 against 1,234), a quiet note asks "same as the line above?". Never blocks.
- **Say it back.** Any line can be read aloud by the on-device voice, digit groups first ("one thousand, two hundred, thirty-four").
- **One thing at a time.** Optional focus mode dims everything but the current line and the keypad.

### 11.6 Finding things by what you want to do
Two routes to the same screens:
- **By task:** "double a recipe", "split a bill", "simplify a fraction", "what is 15% off", "check an argument (modus ponens)", "is this always true (tautology)", "find a derivative", "remainder (mod)". Choosing one opens the right module with an example already filled in.
- **By course or tool:** the existing module names (Calc 1, Discrete, Cooking...).

Implementation: `src/modules/tasks.ts`, a second index beside the registry: `{ id, titleKey, keywords, module, example }`. The search box on home and in the switcher matches tasks first, then modules. A task whose module is not built yet is hidden, so Phase 1 search for "modus ponens" finds nothing; it appears with Discrete in Phase 2. Discrete is Pro; its first worked example (a modus ponens check) is free.

### 11.7 Not disturbing the baseline
- Assist is off by default and every Assist setting defaults to off.
- `src/engine` may not import from `src/modules/assist` (lint rule, same as the existing no-React rule).
- A test runs a table of inputs with Assist settings off and on and asserts identical engine results and identical plain output.
- Assist only adds: it never removes a key, moves a key, or changes what a key does.
- With Assist off, the screens match the pre-Assist screenshots in `docs/screens/`.

### 11.8 What the evidence supports, and what it does not
The design choices are accommodations informed by research, not a proven intervention.
- Number-line training and concrete-then-picture-then-symbol teaching have support in children with dyscalculia or maths difficulty [1][2][3][4]. That is where the three views and the number line come from.
- The clinical guideline review found the best results from specialist-led, individual work on the specific problem area, and says suitable programmes for older adolescents and adults are lacking [5]. An app cannot claim that effect.
- Self-directed computer training helped children with high maths anxiety less [3]. Interventions that give cognitive support or help with emotion reduce anxiety and improve performance on average [6], and removing time pressure is a common recommendation [7]. That is why the calm rules come before any practice feature.

References
1. Kucian et al. 2011, Mental number line training in children with developmental dyscalculia, NeuroImage. https://consensus.app/papers/details/w:a5c8bd07-145f-41f7-bdd8-40085e6eec99/
2. Ebner et al. 2024, A meta-analytic review of the concrete-representational-abstract math approach, Learning Disabilities Research and Practice. https://consensus.app/papers/details/w:40e756b8-32c1-4885-8720-55984dc503a7/
3. Kohn et al. 2020, Efficacy of a computer-based learning program in children with developmental dyscalculia, Frontiers in Psychology. https://consensus.app/papers/details/w:bdbb2d16-c40e-4e84-9c48-5d16dc889511/
4. Mehari et al. 2025, Effectiveness of interventions for school children with developmental dyscalculia, Romanian Journal of Applied Psychology. https://consensus.app/papers/details/w:98fcd99f-bf0c-403d-a725-a4b298bb7301/
5. Haberstroh and Schulte-Körne 2019, The diagnosis and treatment of dyscalculia, Deutsches Ärzteblatt International. https://consensus.app/papers/details/w:a56a43ae-ab01-4c51-9b83-2fb751e8c9ed/
6. Sammallahti et al. 2023, A meta-analysis of math anxiety interventions, Journal of Numerical Cognition. https://consensus.app/papers/details/w:23136bec-5bb6-4436-ab6f-0c1767dbe5d3/
7. D'Souza 2025, Theory-based interventions to reduce math anxiety and enhance achievement, NIJMS. https://consensus.app/papers/details/w:2db613f2-1312-4350-98ea-68326b3d9ba6/

### 11.9 Where each piece lands
- **Phase 1:** the toggle and top-bar switch; place-value bands; fraction bar; key sub-labels; say it back; legible numerals and tints; show precedence with "why this first"; long-press "why is this here" on the operator keys; ballpark line and number line; calm errors; copy check; task index and search for the modules that exist.
- **Phase 2:** the words view for logic ("name your letters") and calculus (rule named per step); task entries for Discrete and Calc 1 to 3.
- **Phase 3:** calm oral drills; the "why" lines included in the PDF step log.

### 11.10 Owner's answer and what it changes (2026-12-07)
The owner said the hard parts were memorising and "why does it even matter, why sit and learn the method when a calculator exists", and that logic (modus ponens and the like) was the part they loved. So:
- **The "why" card opens with a real situation**, not the symbol's name: "4 friends, one bill" before "divide". It also says what does not need remembering: the method. The calculator does the method; the person chooses when.
- **Nothing relies on recall.** Steps, rule names and the names of slips ("affirming the consequent") are shown by the app every time.
- **Logic moves to the front of Phase 2** and is the first thing shown in the mockups. No drills or practice sets are planned before it.
- Mockups of six screens are in `docs/mockups/` (source `assist-and-logic.html`, generated by `scripts/make-mockups.py`, which computes every number and truth-table row). They are designs, not built screens. The owner reviews them before any further building.

### 11.11 Findings from making the mockups
- **None of the three app fonts has the logic symbols** (→ ∧ ∨ ↔). The mockups use JetBrains Mono Bold for them (open licence). Discrete needs a symbol face bundled, or it falls back to whatever the system picks.
- **The pixel heading font joins "f" and "i" into one glyph that reads like "A"** ("find" looks like "And"). Headings must turn ligatures off.
- **The pixel font's 2 looks like 8, and its 5 like S.** Digits must never be set in it: "calc 2" on a tile and the servings number in Cooking both need the typewriter face. Not fixed in the app yet.
- **Adobe:** the connector in this environment cannot generate pictures (its guide says so). An import of the board into Adobe Express was submitted and timed out without confirming; it was not retried.

### 11.12 Open
- Whether store text may say the app is made by someone with dyscalculia. It is true and it is a real differentiator, but it is the owner's personal information and their call.
- ElevenLabs: the owner has a Pro plan, which makes bundling the clips plausible. The licence terms have not been read; that check is still open.

## 12. Spaces and the calm layer (decided and built 2026-12-08)

The owner asked for a stronger difference between regular use, school or college work, and dyscalculia support. Resolution:

- **Two spaces, one layer.** `everyday` and `study` are spaces: same tools, same engine, different front door and a different amount of working shown. `calm` (Numeracy Assist) is a layer that can sit on either. It is deliberately not a third space, because the person this app is for may want calm and logic together.
- **What a space changes.** Home's layout (tiles against a numbered course list) and how much working a tool shows by default (everyday: the answer, steps one tap away; study: the working inline with the rule named).
- **What calm changes.** How much is on screen at once, words beside symbols, reasons written out every time, steps only on tap, no error colour, no selling. It only adds to keys; it never moves or removes one.
- **What neither changes.** Answers, the tools that exist, each tool's colour, and the share card (it leaves the phone, and whether calm is on is private).
- New tools must say what they do in each of the three cases before they ship; "the same in every mode" is allowed but has to be a decision, and is listed in `docs/STATUS.md`.

