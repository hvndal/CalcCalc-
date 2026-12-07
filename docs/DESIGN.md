# CalcCalc — Visual Language & Asset Contract

> Companion to `ARCHITECTURE.md`. This is the contract the illustrators, the UI components and the brand board all follow.
> Direction supplied by the owner: a "handmade computing" zine carousel (pixel display type, typewriter body, hard-shadow cards, pastel fills, hand-written script hints, checkered header strip) — **kept visually blue**.

## 1. Art direction in one paragraph
A calm, handmade, slightly nerdy zine. **Paper** background (`#F9F8F4`), **ink** outlines (`#1C1B1A`), flat pastel fills, **hard offset shadows with zero blur**, squares and pills only for UI chrome, chunky **pixel** headings, **typewriter** body copy, and a **hand-written blue script** for hints ("swipe →"). Everything is lowercase-friendly and warm. The reference's pink is replaced by a blue tint; pink survives only as the *error / clear* colour.

> We borrow the **style** (type pairing, hard shadows, pastel flats, checker strip). We do **not** copy the reference author's illustrations. Every illustration here is original.

## 2. Tokens → `src/design/tokens.ts` (single source of truth)
Paper `#F9F8F4` · ink `#1C1B1A` · cream `#F9F2D3` · mint `#D4E7D9` · rose `#ECC7D1` (errors only) · **blue fill `#C9D1FA`** · **signature blue `#5465F6`** (fills/dots, 4.32:1 — never body text) · **blue text `#3F4FE0`** (5.80:1) · blue-on-tint text `#2B37B8`.
Geometry: border **2 pt**, pill border 1.5 pt, hard shadow **5 pt** cards / **3 pt** keys / **2 pt** pills, radius **0** for cards & keys, **999** for pills, checker strip cell 20×16.
Type: **Pixelify Sans** (display, keys) · **Courier Prime** (body, numerals) · **Caveat** (script hints). Numerals on the calculator display are a *fixed-width* face (checked in `docs/font-coverage.md`).
Themes: `paper` (light) and `carbon` (night). Colourways: **blueprint** (default, free) · strawberry · mint · butter · slate (Pro). `scripts/contrast.mjs` checks every pair (WCAG AA).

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
| Brand | `assets/brand/*.svg`, `icon-1024.png` (+ dark, tinted), `mark-512.png` | built by `scripts/brand/*` | ✅ done |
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

## 6. Motion & haptics (haptics-only feedback in v1)
Key press: 70 ms translate into its shadow + `Haptics.impactAsync(Light)`. Result commit: `notificationAsync(Success)`. Carousel snap: `selectionAsync`. Pro purchase: pixel-square confetti (36 squares, blue/cream/mint) + `notificationAsync(Success)`. **Reduce Motion** → no springs, no confetti; **system haptics off** → silent.

## 7. Voice & copy
Lowercase-friendly, short, a little cheeky, never salesy. Script hints are *instructions*, not ads ("swipe →", "tap & hold a number", "try the cup →"). Brand line: **"fractions stay fractions."** Secondary: "the calculator that shows its work."

## 8. Logo & icon
`cC` pixel-grid monogram (16×10 grid) on a die-cut sticker halo with a hard ink shadow; **ruler, protractor and set-square** behind it; checker strip on top. Icon is a 1024² PNG with **no alpha**; **dark** (indigo) and **tinted** (greyscale, white monogram) variants are generated by `scripts/brand/render-icons.mjs`. Do not recolour the monogram outside the three provided variants.
