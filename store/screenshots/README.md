# store/screenshots

Real App Store screenshots, rendered from the app's web build (not mock-ups).

- `<asc-locale>/iphone-6.9/<slot-id>.png`: 1320 x 2868, RGB PNG, no alpha. 38 locales. Slots 01-07 for all; 08-13 only for en-US, en-GB, de-DE, fr-FR, es-ES, es-MX, pt-BR, it, ja, ko, zh-Hans, ru. Total 338 files, about 36 MB.
- `manifest.json`: one row per placement (asc_locale, in_app_locale, size, slot_id, order, file, width/height, caption, page, sha256).
- `captions/`: caption JSON per in-app locale + README (MACHINE-TRANSLATED, UNREVIEWED).
- `PLAN.md`: the original shot list. `QA.md`: what was inspected and what is still wrong. `qa-render.json`: per-image caption fit data.

Only one size set is produced (1320 x 2868). Apple scales the highest required resolution down to the other iPhone sizes. To add the 1206 x 2622 set run with `--sizes 6.9,6.3` (folder `iphone-6.3`).

## Regenerate

```
export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers   # wherever Playwright's Chromium lives
node scripts/make-store-shots.mjs --workers 4                      # everything (builds the web bundle itself)
node scripts/make-store-shots.mjs --asc de-DE,ja --slots 01,06     # a subset
node scripts/make-store-shots.mjs --dist <dir>                     # reuse an `EXPO_PUBLIC_SHOT=1 npx expo export -p web` output
node scripts/check-captions.mjs && node scripts/check-store-shots.mjs
```

Flags: `--locales` (in-app codes) or `--asc` (ASC codes) or `all`; `--slots 01,02|default|extra|all`; `--out`; `--sizes`; `--workers`; `--no-optimize`. The shot hook (`src/shot/params.ts`, `app/_layout.tsx`) only does anything when the bundle is built with `EXPO_PUBLIC_SHOT=1`; never ship that build.

Suggested `package.json` scripts (not added, by instruction):

```
"shots": "node scripts/make-store-shots.mjs",
"check-captions": "node scripts/check-captions.mjs",
"check-store": "node scripts/check-store-metadata.mjs && node scripts/check-captions.mjs && node scripts/check-store-shots.mjs"
```
