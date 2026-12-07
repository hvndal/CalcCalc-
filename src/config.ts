/**
 * Release-time values the owner must supply. They are placeholders here on purpose:
 * `npm run check-release` fails while any of them is still a placeholder.
 * Set them via EXPO_PUBLIC_* env vars (EAS secrets / .env), never hard-code real keys in git.
 */
export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? 'https://example.com/calccalc/terms';
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? 'https://example.com/calccalc/privacy';
export const SUPPORT_URL = process.env.EXPO_PUBLIC_SUPPORT_URL ?? 'https://example.com/calccalc/support';
