# CalcCalc — status

Updated on every push. "Done" means it exists, is tested or visibly checked, and is pushed.

## Done
- Plan, design system (tokens, contrast checked), logo, icons (light/dark/tinted), poster, Figma + Express exports
- Expo SDK 58 scaffold: router, i18n, zustand, RevenueCat, jest; `tsc`, `expo-doctor` and lint green
- Exact engine: Rat (bigint), parser, formatter, locale number syntax, repeating decimals (350 tests)
- Engine domain modules with tests: units, cooking (64 densities, region cups), inch fractions, money, school steps, lab (calculus, primes, matrices, digits)
- App shell: settings store (persisted), theme, UI kit (Card, Key, Pill, Text), onboarding, home, cooking screen, paywall + purchases adapter

## In progress


## Not done
- Build, Money, School, Lab screens (Calculator + Cooking done)
- Translations (30+ languages) — only `en` exists
- Real screenshots, store pack (metadata per locale, keywords, custom product pages, upload guide)
- Real bundle id, Terms/Privacy URLs, RevenueCat keys (placeholders; `check-release` will refuse them)
- Paywall feature list claims "saved recipes and history" and "all colorways": those must ship or the lines must go
- LICENSES note for OFL fonts, README

## Not touched without a go-ahead
- `eas init`, EAS builds, App Store Connect, Agent Archive account

## Vertical slice (first real screenshots)
`docs/screens/web-*.png` are **web renders** of the actual app (`expo export -p web`, Playwright, 440×956, DPR 1), not device screenshots and not yet store-sized.
Calculator (exact fractions) and Cooking (scale recipe) run end to end from engine to screen.
