#!/usr/bin/env node
// Prints the frozen NumberSyntax table for src/engine/numberSyntax.ts from Node's Intl (full ICU).
// Usage: node scripts/gen-number-syntax.mjs            (prints the generated block)
//        node scripts/gen-number-syntax.mjs --write    (rewrites the block between the markers in numberSyntax.ts)
// The engine never touches Intl at runtime; re-run this only when the locale list changes.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Region-specific rows first, then bare languages (a bare tag is Intl's default region for it).
export const LOCALES = [
  'en-US', 'en-GB', 'en-AU', 'en-CA', 'en-IN', 'en-ZA',
  'fr-FR', 'fr-CA', 'fr-CH', 'de-DE', 'de-AT', 'de-CH',
  'es-ES', 'es-MX', 'pt-BR', 'pt-PT',
  'en', 'fr', 'de', 'es', 'pt', 'it', 'nl', 'sv', 'da', 'nb', 'no', 'fi', 'pl', 'cs', 'sk', 'hu', 'ro', 'bg', 'hr', 'el',
  'tr', 'ru', 'uk', 'id', 'vi', 'ms', 'th', 'ja', 'ko', 'zh', 'hi', 'bn', 'he', 'ar', 'ca', 'sl',
];
// Native digit sets: locale -> CLDR numbering system.
export const NATIVE = { 'ar-EG': 'arab', ar: 'arab', fa: 'arabext', bn: 'beng', hi: 'deva', mr: 'deva' };

/** Latin-digit separators of a locale, read from Intl. Pattern: primary group 3, secondary 2 for the Indian system. */
export function derive(locale) {
  const nf = new Intl.NumberFormat(`${locale}-u-nu-latn`, { maximumFractionDigits: 3 });
  const decimal = nf.formatToParts(1.5).find((p) => p.type === 'decimal').value;
  const big = nf.formatToParts(123456789);
  const group = big.find((p) => p.type === 'group').value;
  const sizes = big.filter((p) => p.type === 'integer').map((p) => p.value.length); // leftmost first
  const pattern = sizes.length > 2 && sizes[sizes.length - 2] === 2 ? '3;2' : '3';
  // minimumGroupingDigits: smallest digit count that still gets a separator is 3 + minGrouping
  let minGrouping = 1;
  for (const n of [1000, 10000]) {
    if (!nf.formatToParts(n).some((p) => p.type === 'group')) minGrouping++;
    else break;
  }
  return { decimal, group, pattern, minGrouping };
}

export function nativeDigits(locale, nu) {
  const nf = new Intl.NumberFormat(`${locale}-u-nu-${nu}`, { useGrouping: false });
  return Array.from({ length: 10 }, (_, i) => nf.format(i));
}

const esc = (s) => [...s].map((c) => (/^[\x21-\x7e]$/.test(c) && c !== "'" && c !== '\\' ? c : `\\u${c.codePointAt(0).toString(16).padStart(4, '0')}`)).join('');
const q = (s) => `'${esc(s)}'`;

export function generate() {
  const out = [];
  out.push('export const NUMBER_SYNTAX_ROWS: Readonly<Record<string, readonly [decimal: string, group: string, pattern: Pattern, minGrouping: number]>> = Object.freeze({');
  for (const l of LOCALES) {
    const d = derive(l);
    out.push(`  ${q(l.toLowerCase())}: [${q(d.decimal)}, ${q(d.group)}, ${q(d.pattern)}, ${d.minGrouping}],`);
  }
  out.push('});');
  out.push('');
  out.push('export const NATIVE_DIGITS: Record<string, readonly string[]> = Object.freeze({');
  for (const [l, nu] of Object.entries(NATIVE)) {
    out.push(`  ${q(l.toLowerCase())}: Object.freeze([${nativeDigits(l, nu).map(q).join(', ')}]),`);
  }
  out.push('});');
  return out.join('\n');
}

const BEGIN = '// BEGIN GENERATED (scripts/gen-number-syntax.mjs)';
const END = '// END GENERATED';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const block = generate();
  if (process.argv.includes('--write')) {
    const file = new URL('../src/engine/numberSyntax.ts', import.meta.url);
    const src = readFileSync(file, 'utf8');
    const a = src.indexOf(BEGIN), b = src.indexOf(END);
    if (a < 0 || b < 0) throw new Error('markers not found in numberSyntax.ts');
    writeFileSync(file, `${src.slice(0, a)}${BEGIN}\n${block}\n${src.slice(b)}`);
    console.log('numberSyntax.ts updated');
  } else console.log(`${BEGIN}\n${block}\n${END}`);
}
