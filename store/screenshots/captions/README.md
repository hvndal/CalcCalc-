# Screenshot captions

One file per in-app locale (`src/i18n/locales/*.json`): `<in-app-locale>.json`. Each slot has `shot.<name>.caption` (the headline, exactly two lines joined by a newline) and `shot.<name>.sub`; the eight default frames also have `shot.<name>.sticker`. `shot.lab.pro` is the "needs calcCalc Pro" line shown on Lab frames.

| slot | name |
|---|---|
| 01-fractions-exact | `fractions` |
| 02-every-tool | `tools` |
| 03-number-help | `help` |
| 04-calculus-steps | `lab` |
| 05-cooking-scale | `cooking` |
| 06-diy-inch-fractions | `diy` |
| 07-money-tip-split | `money` |
| 08-private-offline | `private` |
| 09-cooking-cups-grams | `cookingHalve` |
| 10-diy-round-1-16 | `diyRound` |
| 11-school-steps | `school` |
| 12-school-common-denominator | `schoolDenominator` |
| 13-money-discount | `moneyDiscount` |
| 14-lab-primes-digits | `labDigits` |
| 15-lab-matrices | `labMatrix` |

Limits per line (graphemes): headline 24, sub 48, sticker 26; half that (rounded as in `check-captions.mjs`) for ja, ko, zh-Hans, zh-Hant.
Check with `node scripts/check-captions.mjs`.

## Status of the text

- `en` is hand-written for the 2026-12-25 redesign.
- `en-GB`, `en-AU`, `en-IN` are `en` with British spelling.
- **All other 29 files: MACHINE-TRANSLATED, UNREVIEWED.** Written by a language model, not a native speaker: ca, cs, da, de, es, es-MX, fi, fr, fr-CA, he, hr, hu, id, it, ja, ko, ms, nb, nl, pl, pt-BR, pt-PT, ro, sk, sv, tr, vi, zh-Hans, zh-Hant. Have a native speaker read each one before that locale is uploaded; edit the JSON and re-run `npm run shots -- --locales <locale>`.
- `en-IN` has captions but no images: App Store Connect has no Indian-English localization.
- Non-English headlines differ on purpose where the screen differs: number words are spelled only in English, so frame 03 does not promise words elsewhere, and frame 05 names cups only where the sample recipe uses them.
