# calcCalc

Offline iOS calculator toolbox (Expo SDK 58, TypeScript). Fractions stay fractions.

```
npm install
npm start            # Expo dev server (web works too: press w)
npm test             # engine + app tests
npm run typecheck && npm run lint
npm run check-release   # fails until bundle id, URLs and RevenueCat key are real
```
- `src/engine` pure exact arithmetic (bigint rationals); see `docs/ENGINE_API.md`
- `docs/STATUS.md` what is done / not done; `docs/STORE_UPLOAD.md` App Store Connect guide
- `store/UPLOAD_RUNBOOK_FOR_LLM.md` literal runbook for an LLM that uploads the store screenshots and custom product pages by hand in App Store Connect (files: `store/screenshots/`, regenerate with `node scripts/make-store-shots.mjs`)
- Release values come from env: `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_PRIVACY_URL`, `EXPO_PUBLIC_SUPPORT_URL`; the bundle id lives in `app.json`.
