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
