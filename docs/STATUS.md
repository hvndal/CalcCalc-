# CalcCalc — status

Updated on every push. "Done" = exists, checked, pushed.

## Done
- Design system, logo/icons, poster, Figma + Express exports
- Exact engine (bigint rationals): parser, locale number syntax, formatting, units, cooking (64 densities, region cups), inch fractions, money, school steps, lab — 385 tests green, `tsc` clean, lint 0 errors
- Screens: Calculator, Cooking, Build, Money, School, Lab (Pro), Settings (language/region/theme/colourway), onboarding, paywall
- Pro = Lab + extra colourways (paywall lists only these); everything else free
- 40 in-app locales (checked by `scripts/check-locales.mjs`), script-aware fonts, RTL, plural data
- Store pack: `store/metadata` (50 App Store Connect locales, `check-store-metadata` passes), 5 custom product pages, `docs/STORE_UPLOAD.md`
- Store screenshots: 338 PNGs (1320×2868, no alpha, 38 locales), `manifest.json`, `store/UPLOAD_RUNBOOK_FOR_LLM.md` for a manual uploader
- `npm run check-release` gate for the placeholders below

## Not done / needs the owner
- **Bundle id** is `com.example.calccalc`; **Terms / Privacy / Support URLs** and the **RevenueCat iOS key** are placeholders. `check-release` fails until you set them (env: `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_PRIVACY_URL`, `EXPO_PUBLIC_SUPPORT_URL`, `EXPO_PUBLIC_REVENUECAT_IOS_KEY`; bundle id in `app.json`)
- Apple Developer / App Store Connect record, subscriptions, EAS build: not touched (needs your go-ahead)
- Nothing run on a native device; screenshots are web renders composed into store frames
- Translations (app, store text, captions) are machine-written and unreviewed by native speakers
- Known defects: repeating-decimal bar not shown (calculator shows ≈ approximation); Lab shot has empty space; recipe unit words untranslated in some shots; lab digits keep "." in comma locales (full list: `store/screenshots/QA.md`)
- Subscription field limits and Guideline 3.1.2 Terms placement unverified (see `docs/STORE_UPLOAD.md`)

## Update 2026-12-07 (first launch and answer-based home)

Built and checked on the web build (screenshots `docs/screens/p1b-*.png`, sheet `p1b-sheet.png`):
- First launch: logo (about 3 s, tap to skip), who / age-or-grade / purpose questions, the "numbers are hard for me" switch, and a "your setup" summary. `app/onboarding.tsx`.
- Home: search by task or tool ("what do you want to do?"), up to four tools chosen from the answers, four plain-words task rows when the switch is on, "all tools" to show everything. `app/index.tsx`, `src/features/profile.ts`, `src/modules/tasks.ts`.
- Choosing a task opens its tool with the example filled in (`src/modules/pending.ts`).
- Module registry, tool switcher, "?" sheet, repeating-decimal bar, grams toggle, ratio and step-explain engines (see commit 7b03973).

Not done:
- **The switch promises more than exists.** Today it only changes Home (four rows). Words under keys, steps with reasons, the "why" card, rough answer and copy check are designed (docs/mockups) and their logic is tested, but they are not on any screen.
- Logic (argument checker), Calc 1 to 3, Fractions screen, Homeschool log and PDF, Siri: not built.
- New English strings are not translated: `node scripts/check-locales.mjs` fails for the other 39 languages (they fall back to English). The three old onboarding strings (`onboarding.s1` to `s3`) are now unused.
- Pixel-font digits (2 reads as 8) are still used on the Cooking servings stepper.
- Nothing has run on a device. The logo hold, the keyboard on Home and the switch were only seen in Chromium.
- Settings has a "your setup" section (calm view on or off, change my answers); it was type-checked but not screenshotted.
- Drawings are back: every tool tile, task row and purpose answer has an original line drawing (`src/design/illustrations/tiles.ts`, shown through `src/ui/Art.tsx`). The earlier design board had them; the built app had dropped them. Tool screens themselves (calculator, cooking and so on) still have no drawings.
