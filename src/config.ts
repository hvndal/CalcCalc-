/**
 * Public pages for the app, hosted on the owner's site (mander.tech, repo hvndal/ManderLabs, lib/app-docs.js).
 * An EXPO_PUBLIC_* env var overrides each one. `npm run check-release` fails if any is a placeholder.
 */
export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? 'https://www.mander.tech/apps/calccalc/terms';
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? 'https://www.mander.tech/apps/calccalc/privacy';
export const SUPPORT_URL = process.env.EXPO_PUBLIC_SUPPORT_URL ?? 'https://www.mander.tech/apps/calccalc/support';
