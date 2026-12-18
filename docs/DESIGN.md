# CalcCalc — Visual Language & Asset Contract

> Companion to `ARCHITECTURE.md`. This is the contract the illustrators, the UI components and the brand board all follow.
> Direction supplied by the owner: a "handmade computing" zine carousel (pixel display type, typewriter body, hard-shadow cards, pastel fills, hand-written script hints, checkered header strip). Base colours are the carousel's own pink / cream / mint; **blue is the one accent**.

## 1. Art direction in one paragraph
A calm, handmade, slightly nerdy zine. **Paper** background (`#F9F8F4`), **ink** outlines (`#1C1B1A`), flat pastel fills, **hard offset shadows with zero blur**, squares and pills only for UI chrome, chunky **pixel** headings, **typewriter** body copy, and a **hand-written blue script** for hints ("swipe →"). Everything is lowercase-friendly and warm. Cards rotate through **pink, cream and mint**; the checker strip is ink / pink; **signature blue** marks the active thing (dots, links, the primary key). Errors are coral, so pink stays friendly.

> We borrow the **style** (type pairing, hard shadows, pastel flats, checker strip). We do **not** copy the reference author's illustrations. Every illustration here is original.

## 2. Tokens → `src/design/tokens.ts` (single source of truth)
Paper `#F9F8F4` · ink `#1C1B1A` · **pink `#ECC7D1`** (`rose`) · cream `#F9F2D3` · mint `#D4E7D9` · coral `#F6C4B5` / coral text `#A3271B` (errors) · logo rose `#E46F93` · blue fill `#C9D1FA` · **signature blue `#5465F6`** (fills/dots, 4.32:1 — never body text) · **blue text `#3F4FE0`** (5.80:1) · blue-on-tint text `#2B37B8`.
Geometry: border **2 pt**, pill border 1.5 pt, hard shadow **5 pt** cards / **3 pt** keys / **2 pt** pills, radius **0** for cards & keys, **999** for pills, checker strip cell 20×16.
Type: **Pixelify Sans** (display, keys) · **Courier Prime** (body, numerals) · **Caveat** (script hints). Numerals on the calculator display are a *fixed-width* face (checked in `docs/font-coverage.md`).
Themes: `paper` (light) and `carbon` (night). Colourways: **zine** (default, free: pink fill + blue accent) · blueprint · strawberry · mint · butter · slate (Pro). `scripts/contrast.mjs` checks every pair (WCAG AA).

### 2a. Tool colours (added 2026-12-08)

Each tool has one fixed pastel, `toolFills` in `src/design/tokens.ts`. The same colour is on the tool's home tile, its row chip, its own screen (cards, pills, the title drawing) and its share card. This is on purpose: colour is a landmark that needs no reading and no recall ("money is the green one").

| tool | colour | | tool | colour |
|---|---|---|---|---|
| calculator | the colourway's fill (pink by default) | | lab | aqua `#BFE8DF` |
| cooking | peach `#FAD4B4` | | fractions (planned) | lilac `#DDD0F5` |
| build | sky `#C5E3F6` | | discrete (planned) | orchid `#EFCDEF` |
| money | sage `#CFE3B4` | | calc 1 / 2 / 3 (planned) | blush `#F9C9C0` / sand `#E8DCC3` / lime `#E4EDA6` |
| school | butter `#F7E08A` | | | |
| loans | apricot `#F0C987` | | dates | teal `#9FD3D0` |
| health (BMI) | iris `#CDBFEF` | | grades | khaki `#D9D09A` |

Rules:
- A tool screen gets its colour from `withTool('<id>', Screen)` at the bottom of its route file; inside it `useTheme().fill` is the tool's colour, so cards and pills need no extra code. New tools: add the id to `toolFills` and wrap the route.
- **Paid colourways** change the accent (links, selected pill, the = key), the calculator's colour and everything that is not a tool (Pro card, settings). They do not repaint the other tools. No tool colour is also a colourway fill, so the calculator never matches its neighbour (tested for every colourway in `src/modules/__tests__/toolColors.test.ts`).
- Every tool colour passes ink at 7:1 and soft ink at 4.5:1 (`npm run contrast`). In Night the pastels stay as they are and their text stays dark ink.
- Colour is never the only signal: each tile also has its name and its drawing.

## 3. Illustration rules (all art)
1. **Pure functions returning SVG strings** (see `src/design/illustrations/common.ts`): `fn({ ...params, colors: ArtColors }) => string`. No React imports, no external images, no fonts inside SVG (labels are drawn by the app as text; if text is unavoidable use `font-family="monospace"`).
2. Default artboard **240×240** (or an explicit `w×h`); outline width `STROKE = 4`, hard shadow `SHADOW = 8` (down-right, ink, no blur). Use `solid()` for the standard "flat fill + ink outline + hard shadow".
3. Palette only: `paper, cream, mint, fill (blue tint), accent, rose, wood, tan, ink` from `ArtColors`. Never hard-code a hex that is not in `ArtColors` (exception: ingredient colours via `ingredientColor()`).
4. Shapes: friendly, geometric, slightly chunky. Physical objects may be round; UI chrome is squares/pills. Miter/round joins as in `svg()`.
5. Colours must come from `ArtColors` so art re-colours for every colourway and for the carbon theme.
6. Every illustration must read at **48 pt** (tiles) and look good at **200 pt** (heroes). Keep detail count low.
7. Accessibility: the *app* supplies the accessible label; art is decorative (`accessibilityElementsHidden`).

## 4. Asset inventory (what exists / who makes it)

| Group | File | Exports | Status |
|---|---|---|---|
| Brand | `assets/brand/*.svg`, `icon-1024.png` (+ dark, tinted), `mark.png`, `lockup.png`, `preview-sheet.png` | built by `scripts/brand/*` | ✅ done |
| Cooking | `src/design/illustrations/cooking.ts` | `measuringCupSvg`, `cupRowSvg`, `spoonSvg`, `spoonSetSvg`, `kitchenScaleSvg`, `ingredientIconSvg`, `bowlHeroSvg` | Phase 1 |
| Build | `src/design/illustrations/build.ts` | `tapeMeasureSvg`, `rulerSvg`, `squareHeroSvg` | Phase 1 |
| Money | `src/design/illustrations/money.ts` | `receiptSvg`, `splitSvg`, `percentBadgeSvg` | Phase 1 |
| School | `src/design/illustrations/school.ts` | `fractionPieSvg`, `fractionBarSvg`, `mixedNumberSvg` | Phase 1 |
| Lab | `src/design/illustrations/lab.ts` | `flaskSvg`, `compassSvg`, `digitsSvg` | Phase 1 |
| Tiles | `src/design/illustrations/tiles.ts` | `tileIconSvg(kind)` for `calculator, cooking, build, money, school, lab, look` | Phase 1 |
| Onboarding | `src/design/illustrations/onboarding.ts` | `heroFractionSvg`, `languageGlobeSvg`, `proConfettiSvg` | Phase 2 |
| Brand board | `design/brand-board.html` → PNG → Figma | all of the above in one sheet | Phase 1 |

## 5. Components (React Native, built in Phase 2 on top of tokens)
`Strip` (checker) · `Pill` · `Card` (hard shadow) · `Key` (press = translate into its shadow) · `Display` (digits + `Fraction` + `Radical`) · `Tape` · `TileGrid` · `ScriptHint` (Caveat + hand-drawn arrow) · `Dots` (page dots, active = signature blue) · `Sheet` · `PaywallCard`.

## 6. Motion, haptics & sound
Motion has three tiers (values live in `motion` in `src/design/tokens.ts`; the decisions are pure functions in `src/ui/motionPlan.ts`):
- **Tier 1, keys** (digits, operators, delete, `=`): a press state only. The face drops 3 pt into its hard shadow in **50 ms** (`motion.tier1`) and comes back in 50 ms. No spring, no bounce, no scale.
- **Tier 2, state changes** (pills, other pressables, card lift): one settle spring (`motion.settle`, bounce at most 0.15, about 200 ms). The hard shadow opens and closes (key 3 to 0, card 5 to 8 when lifted) and is never blurred.
- **Tier 3, results and sheets** (`ResultLand`, `Sheet`): the tell spring (`motion.tell`, bounce up to 0.3, about 360 ms). Skippable by touch; never blocks input.
The spring numbers are set by hand as a starting point. They are not derived from Apple's duration-and-bounce scale and have not been tuned on a device yet.

**Reduce Motion** (the phone's setting), the calm setting and screenshot builds: no springs and no travel. Keys still show the pressed state at once; sheets and results cross-fade only under Reduce Motion, and simply appear in calm mode and in screenshots. Every motion has a correct end state with motion off.

**Haptics** (one per visible event; Settings has a Haptics switch, on by default): key = light impact on touch-down, choices = selection, going somewhere = medium impact, `=` = heavy impact, success = notification success, error = notification error. **Sounds** are a separate Settings switch, **off by default** until the clips are auditioned on a device; they never play with the phone's silent switch on. Both switches are read in `src/feel/feel.ts`.

**Pro purchase confetti** (36 pixel squares, `motion.confettiPixels`) is designed but **not built yet**: only the count exists in code today.

## 7. Voice & copy
Lowercase-friendly, short, a little cheeky, never salesy. Script hints are *instructions*, not ads ("swipe →", "tap & hold a number", "try the cup →"). Brand line: **"fractions stay fractions."** Secondary: "the calculator that shows its work."

## 8. Logo & icon
The mark is a **pink "c" hugging a blue "C"**: plain geometric letters (not pixel) with a retro paper-coloured inline stripe, the c's top arm in front of the C and its bottom arm behind, flat fills, ink outline, hard ink shadow, tilted five degrees. One tilted cream card with a **calculus plot** (a curve, its tangent line and point, the shaded area under it and an integral sign) peeks out behind the C. Keep it this simple: no extra cards, tools or text inside the icon.
The icon is the mark on plain paper with **no checker strip**: a 1024² PNG with **no alpha**, plus **dark** and **tinted** (greyscale) variants. The lockup sets the mark beside `calcCalc` in the pixel display face with the typewriter subtitle "fractions stay fractions." underneath. Everything is generated by `scripts/brand/build-brand.mjs` + `render-icons.mjs`; do not recolour the mark outside the three provided variants.

## 9. Screens, Figma and Adobe Express
- `design/screens.html` (+ `screens.png`) holds the seven key screens at 390×844: onboarding, language, toolbox, calculator, cooking, paywall, look & feel. Built by `scripts/design/build-screens.mjs` from the tokens. The checker strip is **off** on app screens (one flag in that script).
- Figma file "calcCalc — app screens": https://www.figma.com/design/fmspSW8ZG7MVefvKfP0s12 (imported from `screens.html`, one frame per screen).
- `design/poster.html` (+ `poster.png`) is the 1080×1350 promo poster, built by `scripts/design/build-poster.mjs`. `poster-express.html` is the same poster with Adobe Fonts (Pixelify Sans, Courier Std standing in for Courier Prime); it is the source of the Adobe Express document "calcCalc promo poster".
- The paywall frame follows the App Review findings: billed price largest, savings smaller and below it, trial wording only when eligible, Restore / Terms of Use / Privacy Policy present, shipped features only.
