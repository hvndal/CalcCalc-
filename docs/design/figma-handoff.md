# CalcCalc design system v2: Figma handoff

Written by the art-direction review pass, 2026-12-18. App source was not edited. Gradient numbers are in `docs/design/gradients.json` (read that for exact stops, angles and per-stop contrast).

## 1. The file

Figma file: https://www.figma.com/design/um46YqnSXxqSW1I8xKUtgD (name: "CalcCalc design system v2", team plan `team::1482334730630985438`).

| Page | Root node | What is on it |
|---|---|---|
| Tokens | 0:1 / board 2:2 | Variable collections (Palette, Colourway with 6 modes, Spacing, Radius, Geometry and shadow, Motion), 21 original gradient paint styles under `CalcCalc/` plus 2 added in review, contrast table |
| Adobe harvest | 1:2 / board 3:2 | What the owner Adobe account holds, licence state, Stock candidates (unlicensed), type palette candidates, spend |
| Shaders | 1:3 / board 4:2 | 5 authored Figma shaders (paper grain, riso halftone, soft aurora, glass caustic, confetti pixel burst) with ids and parameters |
| Components | 1:4 / board 6:2 | Key set, Card, Pill, Result card, GlassChip with flat fallback, Sheet (glass toolbar and flat), Paywall hero (glass CTA and flat fallback) |
| Core screens | 7:3 | Home, Calculator (zine and mint), Onboarding 1 to 3 (zine and mint), callouts, answer-travel storyboard |
| Signature interactions | 7:2 | Living ruler, fraction cancelling, argument flow: 5-frame storyboards with tier annotations |
| Tools and money | 15:2 / board 15:3 | Receipt, coins, measuring cup, calculus pen, primes sieve, matrix, locked tool, paywall x5, settings x2 |

## 2. Component to source mapping

Mapping is by name and by the first doc comment in each `src/ui` file. It is not a Code Connect mapping and no `figma.config`/Code Connect files were created. Treat as a starting point and confirm when building.

| Figma | Node | src file(s) |
|---|---|---|
| Key (Idle, Pressed, Highlight, Equals); `Core / Key (screen)` Digit, Operator, Equals, Danger, Pressed | 6:21, 8:22 | `src/ui/Key.tsx`, `src/ui/Press.tsx` (press value, 50 ms down) |
| Card | in 6:28 | `src/ui/Card.tsx` |
| Pill | 6:37 | `src/ui/Pill.tsx` |
| Result card (sheen gradient, hero number) | 6:39 | `src/ui/ResultLand.tsx` on a `Card` |
| GlassChip (glass and flat) | 6:50, 6:52 | `src/ui/Glass.tsx`, `src/ui/glassPlan.ts` (expo-glass-effect) |
| Sheet with grabber (glass toolbar, flat fallback) | 6:62, 6:69 | `src/ui/Sheet.tsx` |
| Paywall hero (glass CTA, flat fallback 26:185) | 6:85 | `app/paywall.tsx`, `src/ui/paywallPlan.ts` |
| Pro seal | Tools and money paywall | `src/ui/ProSeal.tsx` |
| Calm switch | Core screens Home | `src/ui/CalmSwitch.tsx` |
| Screen background (aurora) and header chip | Core screens | `src/ui/Screen.tsx` |
| Ruler (living ruler) | 9:2 | `src/ui/Ruler.tsx` |
| Fraction cancelling | 11:903 | `src/ui/Cancel.tsx`, `src/ui/Fraction.tsx` |
| Argument flow | 12:1429 | `src/ui/Flow.tsx` |
| Receipt print | 16:6 | `src/ui/Receipt.tsx`, `src/ui/receiptPlan.ts` |
| Measuring cup | 18:22 | `src/ui/Cup.tsx`, `src/ui/cupLevel.ts` |
| Calculus pen graph | 19:31 | `src/ui/PenGraph.tsx`, `src/ui/penPath.ts` |
| Primes sieve | 19:134 | `src/ui/Sieve.tsx`, `src/ui/sieveMath.ts` |
| Confetti pixel burst | Shaders 4:2, paywall success | `src/ui/Confetti.tsx`, `src/ui/confettiPlan.ts` |
| Print run (settings colourway) | 23:226 | `src/ui/printRun.ts` |
| Share card | not drawn | `src/ui/ShareCard.tsx` (no Figma frame) |
| Motion tiers | Tokens Motion collection | `src/ui/Motion.tsx`, `src/ui/motionPlan.ts`, `src/design/tokens.ts` `motion` |

Matrix ripple (20:57), locked tool (20:184) and the other module screens map to `app/lab.tsx`, `app/money.tsx` etc. No dedicated component file was matched.

## 3. Implementation notes the code owner needs

- `package.json` has `react-native-svg` and `expo-glass-effect`. It does NOT have `expo-linear-gradient` or `@shopify/react-native-skia`. Every gradient in `gradients.json` can be drawn with react-native-svg `LinearGradient`/`RadialGradient` (the `svg` block gives bounding-box coordinates). Adding `expo-linear-gradient` is a dependency decision for the owner.
- The Figma shaders (grain, halftone, aurora, caustic, confetti) are design references. They do not run in the app. In the app: aurora = static SVG radial blobs, grain = a low-opacity noise PNG or SVG pattern, halftone = an SVG dot pattern on illustrations only.
- Hero-number gradient is gradient-filled text. In RN that needs react-native-svg `<Text fill="url(#g)">` or MaskedView, with solid `#2B37B8` as the fallback. Only for 32 px and larger display text (see contrast).
- Glass is Figma's native GLASS effect, an approximation of iOS 26 Liquid Glass. Build with `GlassView` and use the `glass/tint` lift only as the flat/Reduce Transparency tint. Floating layer only.
- Tokens that need adding to `src/design/tokens.ts` (not done, source untouched): the gradient table, `glass/tint`, and the two key-digit gradients. `motion.tell.approxMs` is already 360, which now matches Figma.

## 4. What the review pass changed in Figma (see section 6 for why)

1. Digit keys: replaced the radial "hot spot" gradient with crisp linear styles `CalcCalc/riso/zine/key-digit` and `CalcCalc/riso/mint/key-digit` (main component `Core / Key (screen)` Digit, plus 10 mint key faces).
2. Components page: Sheet toolbar inset from the rounded corner (toolbar radius 14), Paywall hero shortened and a real flat-fallback paywall added beside the glass one (the title promised one, none existed), title corrected.
3. Contrast: tier-3 text and variable aligned to the brief (see below), "answer travels" 22 px hint and "2 meets 2" hint darkened to blueDeep, struck sieve numbers raised from 50% to 70% ink, four rows added to the contrast table, mislabelled hero row clarified.
4. Tier 3 duration: variable `motion/tier3/duration-ms` 600 changed to 360, and every annotation that said 600 ms for a tell changed to about 360 ms. The brief (section 5) and `tokens.ts` say 250 to 450 ms; Figma said 600 ms.
5. Text corrections: Adobe harvest spend line (said one `generate_vector_illustration` call; the build report says none; now worded as disputed/unverified), Shaders paper-grain note (said it pairs with a NOISE effect that the Plugin API had rejected), Tokens float labels rounded, Tokens gradient grid default white fill removed.

## 5. Assets and licence state

| Asset | Source | Licence state |
|---|---|---|
| All gradients, glass approximations, components, screens, storyboards, illustrations (shapes) | Built in Figma by script | Created for this project, no third-party material |
| 5 shaders (paper grain `fc32996c-7564-4a7d-b61b-40b979e8df5c`, riso halftone `e0507dc6-d51f-49b9-aeac-38c1dfe63d5c`, soft aurora `ec04b821-3999-4027-b539-9b014e22aa98`, glass caustic `308fe34a-8783-498f-8b3a-dc4848bbedea`, confetti `9092985d-735a-44a1-a03b-c972a0307781`) | Generated with Figma `create_shader` | Authored for this project. Plan-library shaders, ownership terms not independently checked |
| Fonts: Pixelify Sans, Courier Prime, Caveat, JetBrains Mono | Figma font library; Pixelify Sans also confirmed in Adobe Fonts (Google foundry) | Open-source families. Licence text not read in this review |
| Owner Adobe library files (calcCalc promo poster, mockups) | Owner account | Listed on the Adobe harvest page only. Not downloaded or placed |
| `paper-assets.jpg` (owner Adobe) | Owner account | Provenance unknown. NOT used. Do not use until the owner says where it came from |
| 8 Adobe Stock free-tier candidates | Adobe Stock search | Not licensed, terms not visible. NOT used |
| ElevenLabs images | not used | none |
| Figma AI illustration (`generate_vector_illustration`) | disputed: build report says 0 calls, an earlier page said 1; unverified | unverified |

Nothing with an unseen licence is in the file. The owner's other-project assets (Watched Pot, BorderDays, neiro and others) are listed on the Adobe harvest page and not used.

## 6. Review verdict notes (what was flat, what fought the identity)

- Gradients are consistent with the zine hard-edge identity: soft fills sit inside 2 pt ink borders with hard 3/5 pt shadows and no blur on cards, so the softness reads as printed ink, not glossy UI.
- What still read as 2008: the radial hot spot on digit keys (fixed). Not fixed: glass chips are very faint on the pale aurora (the "Everyday", "Calculator" and "Home" chips almost disappear at rest). They pass as labels but the glass is not visibly "glass" in static frames.
- Hero-number gradient on the result card is 4.01:1 at the worst stop (#3F4FE0 on #ECC7D1). That passes the 3:1 large-text rule only. The earlier table row compared it to the paper background (5.80:1), which flattered it. The honest row is now in the contrast table.
- Rose-to-blue hero gradient on the mint calculator reads off-palette (a rose stop on a green card). Passes contrast (min 4.87) but is a taste call. Mint hero-number is an inline gradient, not a style.

## 7. Credits spent

Adobe generative credits 0. Adobe Stock licences 0. ElevenLabs 0. Figma AI credits: none reported; the shader `create_shader`/`update_shader` calls reported no cost. This review pass made no generation calls of any kind, only plugin edits and screenshots. Earlier build notes disagreed on whether one `generate_vector_illustration` call was made; the build report says none, the Adobe harvest page text said one. The Adobe harvest page now states this as disputed and unverified rather than "none"; no call log was available. Treat the Figma AI credit figure as unverified.

## 8. Unverified or not done

- Motion is annotation text and static storyboards only. No Figma keyframes or prototype transitions exist. Nothing animates in the file. figma-use-motion was not used by any pass.
- Spring numbers (settle bounce 0.15, tell bounce 0.3) are the brief's, set by hand, not tuned on a device.
- Ruler and argument-flow timelines (Signature interactions) still show 600 ms slots for the tell frames; I relabelled them "360 + hold" but did not re-space the timeline bars.
- Screenshots viewed in review: Tokens, Adobe harvest, Shaders, Components, Home zine, Calculator zine and mint (before and after the key fix), Onboarding 1 zine, Ruler storyboard, Answer-travel storyboard, Receipt, Paywall rest, Settings rest, Primes sieve. NOT individually viewed: Home mint, Onboarding 2 and 3 (zine and mint), Onboarding 1 mint, storyboards 2 and 3, coins, cup, calculus, matrix, locked tool, paywall retinted/in-progress/success, print-run settings.
- Shaders: the glass caustic and confetti demo frames render blank or one pixel in a static screenshot. Not verified animated.
- Aurora contrast is checked against its slot colours, not every animated blend.
- Glass contrast (5.97:1 worst) assumes the lift tint. The native iOS material blends differently and was not measurable here.
- "Off" toggle track in Settings looks faint; its non-text contrast against paper was not measured.
- Sieve struck numbers at 70% ink are 6.2:1 by calculation; hierarchy against survivors was not re-viewed after the change.
- Inline (unstyled) gradient fills on the Signature, Core screens and Tools pages are now in `gradients.json` as `inline/*` entries (ruler body, mint key face, Pro card, mint result sheen, tool tiles, halftone blobs, fades), flagged `figmaPaintStyle: false`. Coin, onboarding swatch and strawberry retint fills were not found as unstyled gradients by the read-only scan, so they are presumably styled or solid; not individually confirmed.
- 'AC' renders like 'AO' and 'C' like 'O' in Pixelify Sans at display sizes in Figma. This is a font rendering look, unchanged. Check the app's font build.
- Home copy says "Six colourways" while the paywall says "Five colourways". Both can be true (free plus five) but the copy should be reconciled.

- Faint glass chips on pale aurora in static frames: flagged, not fixed in this pass (the header chip instance structure was not checked, so no safe single-component edit was made). The Settings off-toggle contrast, timeline bar re-spacing after the 360 ms relabel, and 'Six' vs 'Five' colourways copy also remain open.
- Four colourways (blueprint, strawberry, butter, slate) have no key-digit paint style; formula and ink ratios are in gradients.json conventions.
- Caveat hint fills 10:1106 and 11:710 are raw hex #2B37B8, detached from the Palette variable.
