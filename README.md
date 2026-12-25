# calcCalc

Offline iOS calculator toolbox (Expo SDK 58, TypeScript). Fractions stay fractions.

## Run it

```
npm install
npm start                 # Expo dev server (press w for web)
npm test                  # engine and app tests
npm run typecheck && npm run lint
npm run check:content     # translations, store captions, store pictures, store text
```

## Where things are

| folder | what is in it |
|---|---|
| `app/` | one file per screen |
| `src/engine/` | exact arithmetic, no UI (`docs/ENGINE_API.md`) |
| `src/modules/`, `src/ui/`, `src/features/` | tool logic, shared components, app features |
| `src/i18n/locales/` | app text in 33 languages (machine translated outside English) |
| `assets/` | fonts, icon, sounds |
| `store/` | App Store text, screenshots and custom product pages |
| `scripts/` | screenshot renderer and checks |
| `docs/` | status, design and release notes |

## Release to TestFlight

GitHub Actions, workflow "CalcCalc TestFlight" (`.github/workflows/testflight.yml`). Run it from the Actions tab.
It needs the repository secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` and `APPLE_TEAM_ID`, and reads
`EXPO_PUBLIC_REVENUECAT_IOS_KEY` and `EXPO_PUBLIC_SUPPORT_EMAIL` from repository variables.
Without the RevenueCat key, purchases do not work in the build.

## Header and search results images

In `store/creative/<locale>/`: `header-21x9.png` and `search-3x2.jpg`.
**Upload instructions: [`store/creative/README.md`](store/creative/README.md).**

## Store pictures

`node scripts/make-store-shots.mjs` renders them into `store/screenshots/`. Upload by hand or follow
`store/UPLOAD_RUNBOOK_FOR_LLM.md`. See also `docs/STORE_UPLOAD.md`.
