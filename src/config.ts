/**
 * Public pages for the app, hosted on the owner's site (mander.tech, repo hvndal/ManderLabs, lib/app-docs.js).
 * An EXPO_PUBLIC_* env var overrides each one. `npm run check-release` fails if any is a placeholder.
 */
export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? 'https://www.mander.tech/apps/calccalc/terms';
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? 'https://www.mander.tech/apps/calccalc/privacy';
export const SUPPORT_URL = process.env.EXPO_PUBLIC_SUPPORT_URL ?? 'https://www.mander.tech/apps/calccalc/support';

/**
 * The numeric App Store Connect id of the app (App Information > Apple ID). Unknown until the app record exists, so it is
 * empty here and the "Rate on the App Store" row in Settings stays hidden until it is set (EXPO_PUBLIC_APP_STORE_ID, or
 * `ios.appStoreUrl` in app.json).
 */
export const APP_STORE_ID = process.env.EXPO_PUBLIC_APP_STORE_ID ?? '';
/**
 * Where private feedback goes (mailto:). Empty until the support address is known; the "Send feedback" row stays hidden
 * until it is set (EXPO_PUBLIC_SUPPORT_EMAIL). Use the same address as the Support page.
 */
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '';
