# Screenshot captions

One file per in-app locale (`src/i18n/locales/*.json`, 40 locales): `<in-app-locale>.json`, a flat object with 14 keys:
`shot.<name>.caption` for the 13 slots plus `shot.lab.pro` (the "needs calcCalc Pro" line shown on Lab slots 06, 12, 13).

Key to slot map (the first seven keys are fixed by `store/screenshots/PLAN.md`; 08-13 are new, because PLAN's `shot.cooking.caption` etc. cannot be shared with a second slot):

| slot | key |
|---|---|
| 01-fractions-exact | `shot.fractions.caption` |
| 02-cooking-scale | `shot.cooking.caption` |
| 03-diy-inch-fractions | `shot.diy.caption` |
| 04-money-tip-split | `shot.money.caption` |
| 05-school-steps | `shot.school.caption` |
| 06-lab-derivative | `shot.lab.caption` (+ `shot.lab.pro`) |
| 07-private-offline | `shot.private.caption` |
| 08-cooking-cups-grams | `shot.cookingHalve.caption` (see deviations in `../README.md`) |
| 09-diy-round-1-16 | `shot.diyRound.caption` |
| 10-school-common-denominator | `shot.schoolDenominator.caption` |
| 11-money-discount | `shot.moneyDiscount.caption` |
| 12-lab-primes-digits | `shot.labDigits.caption` (+ `shot.lab.pro`) |
| 13-lab-matrices | `shot.labMatrix.caption` (+ `shot.lab.pro`) |

Limits: <= 40 characters (graphemes) for Latin and other alphabets, <= 20 for ja, ko, zh-Hans, zh-Hant.
Check with `node scripts/check-captions.mjs`. Captions are composed into the image by `scripts/make-store-shots.mjs`.

## Status of the text

- `en` is hand-written from PLAN.md. Two deliberate edits: `shot.lab.caption` is "the math lab" (PLAN says "the maths lab"; US spelling for the US listing; `en-GB`, `en-AU`, `en-IN` use "the maths lab"), and 08-13 are new.
- `en-GB`, `en-AU`, `en-IN` are hand-adapted from `en` (identical except spelling).
- **All other 36 files: MACHINE-TRANSLATED, UNREVIEWED.** Written by a language model, not a native speaker: ar, bg, ca, cs, da, de, el, es, es-MX, fi, fr, fr-CA, he, hi, hr, hu, id, it, ja, ko, ms, nb, nl, pl, pt-BR, pt-PT, ro, ru, sk, sv, th, tr, uk, vi, zh-Hans, zh-Hant. Have a native speaker read each one before that locale is uploaded; edit the JSON and re-run `npm run shots -- --locales <locale>`.
- Slot 08's caption describes what the screen really shows (halving a recipe), not cups to grams.
- `bg` and `en-IN` have captions but no images: App Store Connect has no Bulgarian or Indian-English localization.
