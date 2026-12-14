#!/usr/bin/env node
// Fails (exit 1) while release placeholders remain. Run before any preview/production build.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
const env = process.env;
const config = readFileSync(new URL('../src/config.ts', import.meta.url), 'utf8');
const problems = [];
const bid = app.ios?.bundleIdentifier ?? '';
if (!bid || /^com\.example\./.test(bid)) problems.push(`ios.bundleIdentifier is a placeholder: "${bid}"`);
for (const [k, label] of [['EXPO_PUBLIC_TERMS_URL', 'Terms of Use URL'], ['EXPO_PUBLIC_PRIVACY_URL', 'Privacy Policy URL'], ['EXPO_PUBLIC_SUPPORT_URL', 'Support URL']]) {
  const v = env[k] ?? config.match(new RegExp(k + " \\?\\? '([^']+)'"))?.[1];
  if (!v) problems.push(`${label}: ${k} is not set`);
  else if (/example\.(com|org)/.test(v) || !/^https:\/\//.test(v)) problems.push(`${label} is a placeholder or not https: ${v}`);
}
const rc = env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '';
if (!rc) problems.push('EXPO_PUBLIC_REVENUECAT_IOS_KEY is not set (the build would offer no purchases: no prices, no Pro)');
else if (/^test_/.test(rc) || !/^appl_/.test(rc)) problems.push('RevenueCat key must be the production iOS public key (appl_…), not a test_ key');
if (env.EXPO_PUBLIC_SHOT) problems.push('EXPO_PUBLIC_SHOT is set: the screenshot flag must never ship (unset it for a store build)');
// Expo inlines .env files into the bundle, so a flag committed there would ship just the same.
const root = fileURLToPath(new URL('../', import.meta.url));
for (const f of readdirSync(root)) {
  if (!/^\.env(\..*)?$/.test(f)) continue;
  if (/^\s*EXPO_PUBLIC_SHOT\s*=/m.test(readFileSync(root + f, 'utf8'))) problems.push(`${f} sets EXPO_PUBLIC_SHOT: the screenshot flag must never ship`);
}
if (app.ios?.supportsTablet !== false) problems.push('ios.supportsTablet must be false');
if (problems.length) {
  console.error('check-release: NOT READY\n - ' + problems.join('\n - '));
  process.exit(1);
}
console.log('check-release: ok');
