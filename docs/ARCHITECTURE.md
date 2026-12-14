# CalcCalc — Architecture Plan

> Status: **v0.1 plan** (written 2026-12-07). Companion docs: `DESIGN.md` (visual language & assets), `ENGINE_API.md` (engine contract) — both written in the next phases.
> Things I could not verify from this sandbox are marked **[verify]** and collected in §15.

---

## 0. Summary

CalcCalc is an **offline iOS calculator toolbox** built with **Expo (React Native) + TypeScript**.

* **Core promise:** *fractions stay fractions.* Every result is kept exact (`1/3`, `2 1/3`, `√8 = 2√2`) and shown next to its decimal (`0.3̅`).
* **A toolbox, not just a keypad.** Home is a big, friendly grid: **Calculator · Cooking · Build · Money · School · Lab**. Everyone can open every section; Free gives the essentials, **Pro** gives depth.
* **Pro = $3.99 / month** (plus an annual plan), via RevenueCat. One screen, one tap, no account.
* **Look:** the "handmade computing" zine style from the reference — pixel display type, typewriter body type, hard ink offset shadows, checkered strip, hand-written blue script hints — **blue-first**.
* **Global from day one:** 30+ languages, locale-correct decimal separators, regional cooking units, RTL, localized App Store metadata.

## 0.1 As built in v1 (supersedes anything below that disagrees)

* **Free:** Calculator, Cooking, Build, Money, School, all languages, Night theme, the default colourway. Nothing essential is gated.
* **Pro** (monthly and yearly subscriptions, plus a one-time `calccalc.pro.lifetime` purchase; prices are placeholders: the mock in `src/entitlements/mock.ts` uses $3.99 / $24.99 / $39.99, and no lifetime price is set in the repo): the **logic** checker (`app/discrete.tsx`), the **Lab** (calculus, primes, matrices, digits), the extra **colourways** and five app icons. The paywall lists four lines (`paywall.f1` to `f4` in `src/i18n/locales/en.json`); `f4` (the icons) shows only where the phone can change its app icon. The store text must say the same (Guideline 2.3.2). The tables in 2.1 that put cups-to-grams, stacked discounts and step-by-step working on the Pro side are **not** what shipped: those are free.
* **Paywall rules applied (App Review findings):** the billed price is the largest text; the savings badge is smaller and below it; a trial line shows only when the store says the user is eligible, with the store's own wording; Restore, Terms of Use and Privacy Policy are on screen.
* **Purchases:** `src/entitlements` has a mock adapter (web, Expo Go, jest) and a RevenueCat adapter with `deviceIdentifierCollectionMode: MANUAL_ONLY`. Without `EXPO_PUBLIC_REVENUECAT_IOS_KEY` the mock is used; `npm run check-release` fails in that case.
* **iPhone only** (`supportsTablet: false`).
* **Languages:** 40 in-app locale files (English plus 36 machine-translated languages and the en-GB/en-AU/en-IN varieties), resolved by `matchLocale`; unreviewed by native speakers. Pixelify/Courier fall back to system fonts for Cyrillic, Greek, Vietnamese, CJK, Arabic, Hebrew, Indic and Thai (`src/i18n/fontPolicy.ts`).
* **Store:** App Store Connect lists 50 locales; keywords are limited to 100 **bytes**. See `docs/STORE_UPLOAD.md` and `store/`.

## 1. Goals and non-goals

**Goals**
1. A product a *wide* audience can use on day one (cooks, makers, shoppers, students, parents) with a deep tier for math people.
2. Recurring revenue target of **$100–200/month** (see §2.5 for the honest math).
3. Works fully offline; no account; no ads; no third-party analytics.
4. Adding a language = adding one JSON file + one metadata folder (pipeline, not a project).
5. Everything I can verify on Linux is verified on Linux (unit tests, type-check, web build screenshots).

**Non-goals for v1** (kept out so the paywall never advertises something that does not ship — App Review 2.3.1)
cloud sync · live currency rates (needs network) · graphing · camera/OCR · symbolic calculus & e-graph rewriting · Apple Watch · custom iPad layout · sound effects · Android release (code stays portable; iOS is the target).

---

## 2. Product structure

### 2.1 Home = "Toolbox" (the easy, huge section)

Six large tiles, every one openable by everyone. Pro-only depth is *visible but locked inline* ("Try it" preview → paywall), never hidden.

| Section | Who it's for | **Free** | **Pro** |
|---|---|---|---|
| **Calculator** | everyone | full arithmetic, exact fractions + decimal side-by-side, repeating-decimal bar, `%` keys, memory, tape (last 20), copy | unlimited tape, labelled tape lines, share-as-image cards |
| **Cooking** | home cooks | recipe scaler (up to 5 lines), volume↔volume & weight↔weight, measuring-cup/spoon **visuals** | unlimited lines, **cups↔grams by ingredient** (density table), saved recipes, servings scaler |
| **Build** (inches & fractions) | DIY, sewing, woodworking | inch-fraction add/sub/mul/div, nearest-1/16 rounding, tape-measure visual | feet-inch chains (`5′ 3⅜″ + 2′ 7 5⁄16″`), metric↔imperial, area/volume, saved measurements |
| **Money** | everyone | tip, even bill split, single discount | stacked discounts, tax add/remove, uneven split, "price before tax" |
| **School** (`Maths` in en-GB/AU/IN) | students, parents | fraction visualizer (bars/pies), simplify, mixed↔improper, fraction↔decimal↔percent | step-by-step working (Euclid, common denominators, long division) |
| **Lab** | math people | taste: first 50 digits of π, √2, e, φ; continued fraction of any rational | digits to 10 000, √n digits, continued fractions + best rational convergents, prime factorization / gcd / lcm / modular arithmetic, exact matrices to 4×4 |
| **Look & feel** | everyone | 2 colorways (Blueprint, Night) · all languages · haptics | all colorways + alternate app icons |

**Language is never paywalled.** Wider audience > a few dollars.

### 2.2 Free/Pro design rules
1. **Never block a calculation.** Pro sells depth, convenience and delight.
2. The paywall appears only when (a) the user taps a Pro item, (b) the last onboarding slide (skippable), (c) Settings. Never on launch, never mid-typing.
3. Pro items show their real preview first ("Try it" runs a built-in sample, read-only).
4. Entitlements live in one file (`src/entitlements/features.ts`): `FeatureKey → 'free' | 'pro' | {freeLimit}`. UI asks `can(feature)`; it never checks "isPro" ad hoc.

### 2.3 Onboarding (swipe carousel — mirrors the reference "1/19 … swipe →")

Five slides, one-handed, ~30 seconds, **everything skippable**, no account, no permission prompts.

1. **Language & region** — pre-selected from the device; big list with native names (Português (Brasil), Deutsch, 日本語 …). Region chips show what changes: *units* (metric / US cups / AU tbsp = 20 ml) and *number style* (`1,5` vs `1.5`) with a live sample.
2. **Fractions stay fractions** — tiny live demo: tap `1 ÷ 3 =` → `1/3` and `0.3̅`; swipe to toggle.
3. **What will you use it for?** — chips (Cooking, Building & sewing, Money, School, Just curious). Reorders Home and chooses which Pro preview slide 5 shows.
4. **Make it yours** — colorway picker (blue first), haptics on/off (tap to feel it).
5. **Pro offer** — see 2.4. "Not now" is as prominent as the CTA.

### 2.4 Pro onboarding = "easy as hell"
* **One screen, one tap.** Big button: **"Start 7 days free"** → Apple's purchase sheet → unlocked instantly (confetti of pixel squares). No sign-up, no email.
* Shows exactly: price, billing period, what happens after the trial, "Cancel anytime in Settings".
* Plan choice: the paywall shows one card per store offer on the same screen, yearly first (selected by default), then monthly and the one-time `lifetime` option; there is no "More plans". Prices come from the store; the mock prices ($3.99 / $24.99 / $39.99) are placeholders. Price and trial questions remain open in §15.
* Always visible: **Restore purchases**, **Terms**, **Privacy**.
* The screen highlights the *section the user came from* (e.g. came from Cooking → density conversion preview on top).
* Family Sharing on. Offer-code redemption supported.
* Prices, trial length and plan order come from **RevenueCat Offerings**, so they can change without an app update.

### 2.5 Pricing and the honest earnings math
* Net per monthly sub ≈ **$3.99 × 0.85 = $3.39** (Apple Small Business Program 15 % **[verify enrolment]**). Net per yearly sub ≈ $21.24/yr = $1.77/mo.
* $100–200/mo ⇒ roughly **35–80 paying subscribers** depending on plan mix.
* Illustrative funnel (assumptions, **not a forecast**): 1 000 downloads/mo × 3 % trial starts × 40 % convert ≈ 12 new subscribers/mo; with ~10 % monthly churn the base reaches 35–80 in roughly months 4–8.
* Guideline 3.1.2 wants **ongoing value** for a subscription: commit to a monthly drop (new recipe packs / ingredient densities, colorways, Lab tools) and say so in the plan, not in advance in the paywall.
* "No ads, no tracking, no account" is true and is the pitch. **Do not claim "zero data collected"** — RevenueCat processes purchase data (§7).

---

## 3. Tech stack (versions as published on npm, 2026-12-07)

| Concern | Choice | Why / notes |
|---|---|---|
| Runtime | **Expo SDK 58** (`expo@58.1.1`, `react-native@0.88.1`), Hermes, New Architecture | current `latest`; EAS builds in the cloud (no Mac needed) |
| Language | TypeScript `strict` | |
| Routing | `expo-router@58` (typed routes) | file-based; modals for paywall/language picker |
| Animation / gestures | `react-native-reanimated@4.8`, `react-native-gesture-handler@3.5` | key-press spring, swipe carousel, scrub |
| Graphics | `react-native-svg@15` | logo, illustrations, fractions/radicals drawn natively (no WebView) |
| State | `zustand@5` + `persist` | small, no boilerplate |
| Persistence | `expo-sqlite/kv-store` behind a `KV` interface | works in Expo Go **and** web. **Rejected: MMKV 4** (needs Nitro modules → breaks Expo Go/web preview) |
| i18n | `i18next@27` + `react-i18next@18` + `expo-localization@58` | plurals via `Intl.PluralRules` (Hermes) |
| Purchases | `react-native-purchases@12` (RevenueCat) behind a `Purchases` interface | native-only; **mock adapter** for web, Expo Go and tests |
| Haptics | `expo-haptics` behind a `Haptics` interface | |
| Fonts | `@expo-google-fonts/pixelify-sans`, `courier-prime`, `caveat` (+ per-script fallbacks §8.6) | all OFL |
| Tests | `jest-expo`, `@testing-library/react-native` (few), plain TS tests for the engine | |
| Web preview | `react-native-web` + `react-dom` + Playwright screenshots | **our only way to *see* the UI from Linux**; also produces App Store screenshots |
| Build/ship | EAS Build + EAS Submit (Expo MCP available in this session) | needs the project linked to the owner's Expo account |

**Considered and rejected:** Rust/egglog core in v1 (heavy: custom native module, no Expo Go — revisit for Lab v2 behind the same engine interface) · KaTeX/MathJax in a WebView (latency, offline weight) · Redux · MMKV 4 · StoreKit-direct (RevenueCat is free at small scale **[verify threshold]** and saves receipt-validation work).

---

## 4. Repository layout

```
app/                         expo-router routes (thin: compose screens, no logic)
  _layout.tsx                providers: i18n, theme, fonts, purchases, gesture-handler
  (onboarding)/              5-slide carousel
  (tabs)/  index.tsx (Toolbox) · calculator.tsx · settings.tsx
  cooking/ build/ money/ school/ lab/
  paywall.tsx  language.tsx  (modals)
src/
  engine/                    PURE TypeScript — no React, no Expo imports  (§5)
  design/                    tokens.ts · themes.ts · fonts.ts · components/ · illustrations/ · logo/
  i18n/                      index.ts · locales/<lng>.json · regions.ts · numberFormat.ts · plurals
  entitlements/              features.ts · usePro.ts · purchases/{index.ts,index.web.ts,revenuecat.ts,mock.ts}
  storage/                   kv.ts · migrations.ts
  haptics/                   index.ts
  features/                  calculator/ cooking/ build/ money/ school/ lab/   (screens + hooks per section)
assets/                      icon-*.png · splash · fonts/
store/metadata/<locale>/     name.txt subtitle.txt keywords.txt description.txt promo.txt
scripts/                     check-locales.ts · check-store-metadata.ts · contrast.ts · glyph-coverage.py · shots.ts
docs/                        ARCHITECTURE.md · DESIGN.md · ENGINE_API.md · font-coverage.md
```

Rules: `src/engine` imports nothing from React/Expo (enforced by an ESLint `no-restricted-imports` rule + a test that greps). Screens contain no math. Native modules appear only behind an interface in `src/**/index.ts`.

---

## 5. Engine (`src/engine`) — the product's moat

### 5.1 Numeric model
* **`Rat`** — exact rational on `bigint` (normalized, `d > 0`, gcd-reduced). Add/sub/mul/div/pow(int)/cmp, `toMixed()`, `toDecimal(places)`, **`repeatingDecimal()`** → `{int, nonRepeat, repeat}` (so `1/7 = 0.(142857)`).
* **`Value`** — `Rat | Surd(a·√b, b squarefree) | PiMultiple(q·π) | Approx(scaled-BigInt decimal, ≥ 60 guard digits)`. Operations stay exact while they can; otherwise degrade to `Approx` and *say so in the UI* (`≈`).
* **Percent semantics** (iOS/Casio-style, documented + tested): `50 + 10%` = 55, `50 × 10%` = 5, `10% of 50` = 5, `50 − 10%` = 45.
* **No floating point anywhere in `src/engine`** except `Rat.toNumber()` for drawing (lint-banned elsewhere).

### 5.2 Pipeline
`source string` → **tokenizer** (locale-aware: decimal separator `.` or `,`, optional grouping, unicode `¼ ½ ¾ ⅓ …`, `×÷−`, mixed numbers `2 1/3`) → **Pratt parser** → AST → **evaluator** → `Value` → **formatter** (`exact | mixed | decimal`, locale `NumberFormat`) → display parts.
The keypad emits canonical tokens (`.`); *display* is localized; *pasted text* is parsed with the active locale's syntax first, then the other as fallback, and flagged if ambiguous (`1,234`).

### 5.3 Domain modules (each independently testable)
| Module | Contents |
|---|---|
| `units/` | length, volume, mass, temperature; **region profiles** (US cup 236.588 ml, "metric cup" 250 ml, JP cup 200 ml, UK tbsp 15 ml, **AU tbsp 20 ml**), unit aliases per language |
| `cooking/` | ingredient-line parser (`1 1/3 cups flour`, `½ tsp`, `2 EL Mehl`), scaler, "kitchen rounding" (nearest ⅛ cup / ¼ tsp), density table (~40 ingredients), cup/spoon **fill-level** model for the visuals |
| `length/` | feet-inch-fraction parser/formatter (`5′ 3 3/8″`), nearest 1/2…1/64 rounding |
| `money/` | tip, split, discount stack, tax in/out |
| `school/` | fraction ops *with step traces* (Euclid, LCD), fraction↔decimal↔percent |
| `lab/` | BigInt digit generators (π Machin, e series, √n Newton, φ), continued fractions + convergents, Miller–Rabin / Pollard-ρ factorization, modular inverse / CRT / totient, exact matrices (Bareiss det, RREF, inverse) up to 4×4 |

### 5.4 Quality bar
* Golden tests (≥ 400 cases) incl.: `1/3+1/6=1/2`, `0.1+0.2=3/10`, `√8=2√2`, 1 000 digits of π/√2/e against known prefixes, CF of π `[3;7,15,1,292]`, `1/7` repeating period 6, `5′ 3 3/8″ + 2′ 7 5/16″ = 7′ 10 11/16″`, AU vs US tablespoon, **comma-decimal parsing (`1,5 + 2,25 = 3,75`)**.
* Property tests: `(a/b)·(b/a)=1`, add/sub inverse, parse(format(x)) = x per locale.
* Perf budgets: typical expression < 5 ms; 10 000 digits of π < 500 ms (Lab runs off the UI thread tick via chunked async).

---

## 6. State, storage, navigation
* Stores (zustand, persisted through `KV`): `settings` (language override, region overrides, colorway, haptics, numerals, onboardingDone, interests), `tape`, `recipes`, `entitlementCache` (last known `{active, expiresAt}` for offline start).
* `schemaVersion` + `migrations.ts` from v1 (cheap now, painful later).
* Router is declarative; deep links: `calccalc://cooking`, `calccalc://paywall?from=cooking` (used by widgets/shortcuts later).

---

## 7. Purchases & entitlements

```ts
interface Purchases {
  init(): Promise<void>;
  getOffering(): Promise<{ packages: Pkg[] } | null>;   // monthly, annual, (lifetime)
  purchase(pkg: Pkg): Promise<EntitlementState>;
  restore(): Promise<EntitlementState>;
  subscribe(cb: (s: EntitlementState) => void): () => void;
}
```
* **Adapters:** `revenuecat.ts` (native), `mock.ts` (web, Expo Go, tests; `?pro=1` flag in dev). Metro picks `index.web.ts` on web so the native module is never imported there.
* **Entitlement id:** `pro`. **Products** (placeholders until App Store Connect exists): `calccalc.pro.monthly`, `calccalc.pro.yearly`, `calccalc.pro.lifetime`.
* **Offline:** cache the last `CustomerInfo`; treat `expiresAt` as authoritative until the next successful sync; billing-retry/grace period shown as a gentle banner, not a lock-out.
* **Paywall checklist (Guideline 3.1.2 / 3.1.1):** price + period + post-trial price in text next to the button · Restore · Terms · Privacy · "cancel anytime in Settings" · trial wording matches the actual intro offer · works without network (shows retry, never blank).
* **Privacy:** RevenueCat uses an anonymous app-user ID and receives purchase data → fill the App Privacy labels per RevenueCat's guidance **[verify]**; no ATT prompt; no other SDKs.

---

## 8. Internationalization (the part that is easy to get wrong)

### 8.1 Language ≠ Region
Two independent settings, both defaulting to the device:
* **Language** → strings, plural rules, text direction, font fallback.
* **Region profile** → decimal & grouping separators, measurement system, **cup/tablespoon sizes**, currency symbol for Money, default rounding for Build.
`pt-BR` with US cups, `en-AU` with metric are both legal.

### 8.2 Languages
* **Source of truth:** `src/i18n/locales/en.json`. Everything else is generated + checked.
* **Launch set (target 30+):** `en` (US) + variant overlays `en-GB, en-AU, en-CA, en-IN` · `es` (+`es-MX` overlay) · `pt-BR`, `pt-PT` · `fr`, `fr-CA` · `de` · `it` · `nl` · `sv` · `da` · `nb` · `fi` · `pl` · `cs` · `sk` · `hu` · `ro` · `bg` · `hr` · `el` · `tr` · `ru` · `uk` · `he` (RTL) · `ar` (RTL) · `hi` · `id` · `ms` · `th` · `vi` · `ja` · `ko` · `zh-Hans` · `zh-Hant` · `ca`.
* Then the rest of the App Store Connect list via the same pipeline **[verify current list]**.
* **English variants** differ in *units and vocabulary*, not grammar: `Maths` (GB/AU/IN) vs `Math`, tbsp 15 vs 20 ml, imperial pint 568 ml vs US 473 ml, `en-IN` lakh/crore digit grouping (1,00,000), `en-CA` metric + US cups mix.
* Machine-translated first pass (LLM) **flagged `reviewed: false`** in `locales/_status.json`; native review before each language is marketed.

### 8.3 String pipeline
`en.json` → agents translate → `scripts/check-locales.ts` fails CI on: missing/extra keys · placeholder mismatch (`{{count}}`) · missing CLDR plural forms (`_one/_few/_many/_other` as the language requires) · suspicious length (> 160 % of English on keypad/tile labels) · untranslated copies. A **pseudo-locale** (`xx-PS`: accents + 40 % longer) is rendered in screenshots to catch truncation early.

### 8.4 Numbers — the Portuguese trap
`pt-BR, de, fr, es, it, nl, ru, tr, pl …` use `,` for decimals. Therefore:
* the **decimal key** shows the locale separator; the engine tokenizer takes a `NumberSyntax {decimal, group}`;
* display, tape, copy-to-clipboard and the Cooking/Money screens use `NumberFormat` from `expo-localization` (`decimalSeparator`, `digitGroupingSeparator`) with region override;
* default numerals are **0–9 everywhere** (predictable for a calculator); "native numerals" (Arabic-Indic, Devanagari…) is a Settings toggle.
* tests: every golden number test also runs under `pt-BR`, `de-CH` (`’` grouping), `fr-FR` (narrow no-break space), `en-IN`.

### 8.5 Regional cooking units
Profiles: `us`, `uk`, `au`, `ca`, `metric-eu`, `jp`, `br`. Weight/volume defaults follow the profile (metric countries get grams/ml first, with cups as a toggle). Ingredient names (flour, butter…) are localized in `cooking.ingredients.*`; the unit parser accepts local aliases (`EL`, `TL`, `c. à s.`, `cs`, `xíc.`, `大さじ`, `小さじ`).

### 8.6 Fonts per script
Pixelify Sans / Courier Prime / Caveat are Latin(+Cyrillic?)-centred. `scripts/glyph-coverage.py` (fonttools) writes `docs/font-coverage.md`: for each locale, the % of its alphabet + digits + operators each font covers. Rules:
* digits, operators and the keypad use a **verified fixed-width** face (check advance widths of Pixelify digits; otherwise Courier Prime Bold);
* uncovered scripts fall back per script: ja → *DotGothic16* (OFL pixel), others → system font; display headings in ar/he/hi/th/ko/zh use the system bold with the same blue/ink styling. We do **not** promise pixel type in every script.

### 8.7 RTL (ar, he)
`supportsRTL`, logical styles (`start/end`) everywhere, mirrored layout, **math and keypad stay LTR** (`writingDirection: 'ltr'`, explicit isolates), fractions/radicals never mirrored. Language override across LTR↔RTL requires a reload → prompt "Restart to apply" (or use iOS per-app language).

### 8.8 iOS per-app language
`expo-localization` config plugin `supportedLocales` → `CFBundleLocalizations`, so **Settings → CalcCalc → Language** works, and our in-app picker mirrors it.

### 8.9 App Store metadata & ASO (per locale)
`store/metadata/<locale>/{name,subtitle,keywords,description,promo}.txt` for **every** supported locale, validated by `scripts/check-store-metadata.ts`: title ≤ 30, subtitle ≤ 30, keywords ≤ 100 (comma-separated, no spaces after commas, no word repeated across title/subtitle/keywords of the same locale, no "app"/"free"). Each locale uses the **local word for "calculator"** — *calculadora, Rechner, calculatrice, calcolatrice, rekenmachine, kalkulator, калькулятор, 計算機, 계산기, آلة حاسبة, מחשבון, เครื่องคิดเลข …* — because App Store search matches whole words in the storefront language, not "calc". `CalcCalc` (PascalCase) additionally indexes as *calc*.
Primary category **Utilities**, secondary **Education**; fraction/cooking/tip/split keywords per locale.

### 8.10 QA matrix
Screenshots (web build) for: `en`, `pt-BR` (comma), `de` (long words), `ar` (RTL), `ja` (CJK fallback), `en-IN` (lakh), pseudo-locale — for Home, Calculator, Cooking, Paywall, Onboarding.

---

## 9. Design system (details in `DESIGN.md`)
* Tokens in `src/design/tokens.ts` — sampled from the reference: paper `#F9F8F4`, ink `#1C1B1A`, signature blue `#5465F6`, cream `#F9F2D3`, mint `#D4E7D9`, rose `#ECC7D1` (now only for destructive/error), 2 px ink border, **hard offset shadow** (no blur), checkered header strip, square cards + pill tags.
* **Blue-first:** pale-blue card fill replaces the reference's pink; `#5465F6` is for **fills/dots only** (4.3 : 1 on paper — fails AA for body text); **blue text uses `#3F4FE0`** (5.8 : 1).
* Themes: `paper` (light) and `carbon` (night); **colorways** change only fill/strip accent (Blueprint · Night · Strawberry · Mint · Butter · Slate).
* Components: `Strip, Pill, Card, Key, Display, Fraction, Radical, Tape, TileGrid, ScriptHint, Dots, Sheet`.
* Accessibility: AA contrast checked by script, Dynamic Type, VoiceOver reads fractions as words ("one third"), Reduce Motion disables springs/confetti, haptics respect system setting.
* **Logo:** pixel-grid **cC** monogram with math tools (set-square, ruler, protractor arc, compass) behind it; app icon 1024² PNG **without alpha** + dark + tinted variants.

## 10. Asset pipeline

| Asset | Tool | Output |
|---|---|---|
| Logo, app icon, tiles, cooking/build/money/school illustrations | **hand-written SVG** (deterministic, themeable, tiny) rendered by Playwright/resvg | `src/design/**`, `assets/icon-*.png` |
| Brand board + UI kit (editable for the owner) | **Figma** (`html_to_figma` / `use_figma`) | Figma file in owner's drafts |
| App Store screenshots & marketing cards | Playwright from the web build; **Adobe Express** optional for layout polish (needs `adobe_mandatory_init`) | `store/screenshots/<locale>/` |
| Illustration exploration only | Figma `generate_vector_illustration` (**spends credits — ask first**) | none by default |
| Sound | **skipped in v1** (haptics are the feedback); `Audio` interface stubbed. ElevenLabs only if it is revisited (spends credits) | — |

## 11. Quality gates (all runnable here)
`tsc --noEmit` · `jest` (engine golden + property tests) · `scripts/check-locales` · `scripts/check-store-metadata` · `scripts/contrast` (WCAG AA for every token pair used) · `scripts/glyph-coverage` · `npx expo-doctor` · `npx expo export -p web` + Playwright screenshots (matrix in §8.10) · lint rule keeping `src/engine` pure.
Not runnable here (needs the owner): real-device haptics, StoreKit sandbox purchase, TestFlight.

## 12. Build and release
* `app.json`: `ios.bundleIdentifier` placeholder `com.calccalc.app` (**owner to confirm**), `supportsTablet: true`, `ITSAppUsesNonExemptEncryption: false`, privacy manifest, `expo-localization` `supportedLocales`, alternate icons.
* EAS profiles: `development` (dev client) · `preview` (internal) · `production` (store). Submit via EAS Submit.
* Pre-submission: App Privacy labels, age rating, subscription group + products + localizations, **support URL and privacy-policy URL** (both required — host static pages), review notes explaining that everything runs offline and how to reach Pro (sandbox).

## 13. Phases
0. **Plan** (this doc) → independent review (App Review rules, Expo feasibility, i18n) → amend.
1. **Visual implementation:** tokens, fonts check, logo/icon, components, illustrations (cooking first), brand board in Figma.
2. **App:** engine → shared UI → sections → onboarding/paywall/settings → Home.
3. **Languages:** infra → generate 30+ locales → checks → store metadata.
4. **Polish & submit** (owner: accounts, IDs, devices).

## 14. Risks and mitigations
| Risk | Mitigation |
|---|---|
| Subscription for a "calculator" questioned (3.1.2) / spam (4.3b) | genuine multi-tool depth + monthly content cadence; review notes; consider lifetime option |
| Paywall advertises unbuilt features (2.3.1) | paywall list is generated from `features.ts` entries marked `shipped: true` |
| Comma-decimal bugs in pt/de/fr | tokenizer takes `NumberSyntax`; every golden test runs in ≥ 4 locales |
| Pixel font lacks glyphs | coverage script + per-script fallbacks, no false promises |
| Machine-translation errors | `reviewed:false` flag, native review before marketing a language, length/placeholder checks |
| Expo Go / web can't load native purchases | adapter interface + `.web.ts` + mock |
| Scope explosion | non-goals list; Lab ships only what the engine can *prove* with tests |
| Privacy-label mismatch (RevenueCat) | follow RevenueCat guidance, no "zero data" claims |

## 15. Open questions for the owner / items to verify
1. **Bundle ID**, Expo account/org (`eas init`), App Store Connect app record.
2. RevenueCat account + public iOS SDK key; free-tier threshold **[verify]**.
3. Final prices (**$3.99/mo, $24.99/yr?**), trial length (7 days?), add **Lifetime** (e.g. $49.99) for the anti-subscription crowd?
4. Free caps in §2.1 (tape 20, cooking 5 lines) — adjust after seeing conversion.
5. Support e-mail + hosting for Terms/Privacy pages.
6. Apple Small Business Program enrolment (15 %).
7. Current App Store Connect locale list; Hermes `Intl` coverage on iOS for the plural categories we need.
8. Native reviewers for launch languages.
