// WCAG 2.x contrast check for every colour pair the app uses.
// Run: node --experimental-strip-types scripts/contrast.mjs   (Node >= 22.6)
// Exit code 1 if any pair is below its minimum.
import { contrastPairs } from '../src/design/tokens.ts';

const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex) => {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

let failed = 0;
for (const p of contrastPairs) {
  const r = ratio(p.fg, p.bg);
  const ok = r >= p.min;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2).padStart(5)}:1 (min ${p.min})  ${p.name}  ${p.fg} on ${p.bg}`);
}
console.log(failed ? `\n${failed} pair(s) below minimum` : '\nAll pairs pass');
process.exit(failed ? 1 : 0);
