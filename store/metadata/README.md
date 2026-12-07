# App Store metadata (per locale)

One folder per App Store Connect locale shortcode: **50 locales** (all of Apple's list, fetched 2026-12-07, see `docs/STORE_UPLOAD.md` section 1). Files in each folder:

| file | App Store Connect field | limit |
|---|---|---|
| `name.txt` | Name | 2-30 characters |
| `subtitle.txt` | Subtitle | 30 characters |
| `promotional_text.txt` | Promotional Text | 170 characters |
| `description.txt` | Description | 4000 characters, plain text |
| `keywords.txt` | Keywords | 100 **bytes**, comma-separated |
| `whats_new.txt` | What's New in This Version | 4000 characters |

`whats_new.txt` is **not used for the first version** (App Store Connect only shows the field from version 2 on); it is filled anyway so the validator can demand "no empty file" and so the first update has a starting point.

## Status of the text

| locales | status |
|---|---|
| `en-US` | Hand-written. Reviewed against the engine exports and `docs/STATUS.md`. |
| `en-GB`, `en-AU`, `en-CA` | Hand-adapted from en-US (spelling, "maths", local cup/spoon sizes). Not machine-translated, still not reviewed by a local speaker. |
| **all other 46 locales** | **MACHINE-TRANSLATED, UNREVIEWED.** Written by a language model, not by a native speaker. Keywords were chosen by the model's sense of what people in that market search for; nothing was measured (no keyword tool, no store search volume). The 10 Indic/Urdu locales and `sl-SI` are the weakest: their keyword lists are short (3 or 4 entries) because each character costs 3 UTF-8 bytes and the model was not confident in longer lists. Have a native speaker read every file before that locale is submitted. |

The locales are: ar-SA, bn-BD, ca, zh-Hans, zh-Hant, hr, cs, da, nl-NL, en-AU, en-CA, en-GB, en-US, fi, fr-FR, fr-CA, de-DE, el, gu-IN, he, hi, hu, id, it, ja, kn-IN, ko, ms, ml-IN, mr-IN, no, or-IN, pl, pt-BR, pt-PT, pa-IN, ro, ru, sk, sl-SI, es-MX, es-ES, sv, ta-IN, te-IN, th, tr, uk, ur-PK, vi.

Not every locale should be shipped. A localized listing makes the product page describe the app in that language; a user who installs it and finds an English-only UI will leave a bad review. When this pack was written, `docs/STATUS.md` said only `en` existed in-app, and other steps were adding `src/i18n/locales/*.json` (at the time of writing: ar, bg, ca, cs, da, de, el, en-AU, en-GB, en-IN, es-MX, es, ja, ko, ms, nb, nl, pl, pt-BR, pt-PT, ro, ru, sk, sv, th, tr, uk, vi, zh-Hans, zh-Hant; none for fi, fr, he, hi, hr, hu, id, it and the Indic/Urdu/Slovenian locales). Rule: add a localization in App Store Connect only for a language whose in-app translation ships in the submitted build; for the rest leave the folder in the repo and do not add that localization (the primary language, `en-US`, then shows). Also note that `app.json` `expo-localization.supportedLocales` lists only 12 locales; per-app language in iOS Settings only offers those.

## What the descriptions claim (and the gate)

Every description claims only what the engine in `src/engine` can do (exact fractions, repeating-decimal marking, region cup sizes, inch fractions and rounding to 1/16, tip/split/discount/percent change, step-by-step fraction work, polynomial derivative/integral, prime factors, digits of pi and square roots, exact matrices). The matching screens must exist in the build you submit. See the "claim -> must ship" table in `docs/STORE_UPLOAD.md` section 6.

Deliberately **not** claimed: saved recipes, history/tape, share-as-image, alternate app icons, any number of colorways, a free trial, any price, any in-app language count, "no data collected".

## Rules the validator enforces

Run `node scripts/check-store-metadata.mjs` (plain Node 18+; no npm packages, no install). Exit code 1 on any error.

- Every one of the 50 locale folders exists and contains all six files, none empty.
- Name 2-30 and subtitle <= 30 **graphemes** (`Intl.Segmenter`), promotional text <= 170, description <= 4000, what's new <= 4000.
- Keywords: <= 100 **UTF-8 bytes** (`Buffer.byteLength`), comma separated with **no spaces after commas**, no empty entries, no duplicates, every keyword longer than 2 graphemes, no word from the same locale's name or subtitle repeated (word-segmented per locale; for Japanese, Chinese, Thai also a substring check), no category word ("utilities", "education"), no trademark names (apple, iphone, google, ...), no "free"-type words in 30+ languages, no currency symbols or codes anywhere.
- Every description contains the Apple standard EULA link (Terms of Use requirement for auto-renewable subscriptions; see `docs/STORE_UPLOAD.md` section 1.7).
- No template leftovers (`undefined`, `{{`, `<PLACEHOLDER>`), no HTML tags, no leading/trailing whitespace.
- `store/cpp/*.json`: required fields, deep link `calccalc://<route>`, promo text <= 170 in all 12 required locales, organic keywords are a unique subset of the en-US `keywords.txt`, at most 70 pages.

Apple's pages state only: name 2-30, subtitle 30, promo 170, description 4000, keywords 100 bytes with each keyword longer than two characters, what's new 4000. The comma/no-space format, no duplicates, no repeating name words, no "free"/prices and the trademark list are **conventions** (and Guideline 2.3.7 for prices and trademarks), not limits printed on Apple's field reference.

## Usage without editing package.json

```
node scripts/check-store-metadata.mjs
```

To add an npm script, add this line to the `"scripts"` block of `package.json` (the owner/another step does that; this step does not touch `package.json`):

```
"check-store": "node scripts/check-store-metadata.mjs"
```

## Updating text

Edit the `.txt` file, run the checker. Keep each file as plain UTF-8 with one trailing newline; the validator strips exactly one. Do not hand-edit keywords without re-running the checker: bytes, not characters, are the limit.

## Screenshots

Screenshots for the shipped locales are in `store/screenshots/` (see its README); upload steps are in `store/UPLOAD_RUNBOOK_FOR_LLM.md`.
