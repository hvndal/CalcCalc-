import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  aliquotClass, collatz, convertBase, crt, digitalRoot, digitSum, divisorCount, divisorSum, divisorsOf, extendedGcd, fibonacci,
  fromRoman, gcdSteps, isPrime, toRoman, totient,
} from '../../engine/numbertheory';
import { Field, Pill, Row, Text } from '../../ui';
import { DIG, Lines, Out, card, parseBig, parseSigned } from './kit';

type Mode = 'gcd' | 'divisors' | 'congruence' | 'base' | 'roman' | 'curious';
const MODES: readonly Mode[] = ['gcd', 'divisors', 'congruence', 'base', 'roman', 'curious'];
const BASES = [2, 8, 10, 16] as const;

const group = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

function Big({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ marginBottom: 6 }}>
      <Text variant="small" tone="soft">{label}</Text>
      <Text variant="digitsSmall" style={DIG} selectable>{value}</Text>
    </View>
  );
}

function Gcd({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [a, setA] = useState('1071');
  const [b, setB] = useState('462');
  const x = parseSigned(a);
  const y = parseSigned(b);
  const g = x !== null && y !== null ? gcdSteps(x, y) : null;
  const ext = x !== null && y !== null && x !== 0n && y !== 0n ? extendedGcd(x, y) : null;
  const lines = g ? g.steps.map((s) => `${s.a} = ${s.q} × ${s.b} + ${s.r}`) : [];
  return (
    <>
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Field flex={1} label={t('lab.n.first')} value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={x === null} />
        <Field flex={1} label={t('lab.n.second')} value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={y === null} />
      </View>
      {g && x !== null && y !== null ? (
        <Out landKey={`${a}|${b}`} share={card(t('lab.n.gcd'), { label: t('lab.n.first'), value: `${a.trim()}, ${b.trim()}` }, { label: t('lab.n.gcdWord'), value: String(g.gcd) }, [{ label: t('lab.n.lcmWord'), value: String(g.lcm) }])}>
          <Big label={t('lab.n.gcdWord')} value={group(String(g.gcd))} />
          <Big label={t('lab.n.lcmWord')} value={group(String(g.lcm))} />
          {ext ? <Big label={t('lab.n.bezout')} value={`${x}·(${ext.x}) + ${y}·(${ext.y}) = ${ext.gcd}`} /> : null}
          <Lines title={t('lab.working')} lines={lines} />
        </Out>
      ) : <Out error={t('lab.n.badInt')} />}
    </>
  );
}

function Divisors({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('360');
  const n = parseBig(text);
  const list = n !== null && n >= 1n ? divisorsOf(n) : null;
  const ok = n !== null && n >= 1n;
  const prime = n !== null && n >= 2n ? isPrime(n) : null;
  const cls = n !== null && n >= 1n ? aliquotClass(n) : null;
  return (
    <>
      <Field label={t('lab.n.value')} value={text} onChangeText={setText} keyboardType="number-pad" digits editable={!free} invalid={!ok} />
      {ok && list && n !== null ? (
        <Out landKey={text.trim()} share={card(t('lab.n.divisors'), { label: t('lab.n.value'), value: text.trim() }, { label: t('lab.n.divCount'), value: String(divisorCount(n)) }, [{ label: 'σ(n)', value: String(divisorSum(n)) }, { label: 'φ(n)', value: String(totient(n)) }])}>
          <Big label={t('lab.n.divCount')} value={String(divisorCount(n))} />
          <Big label={t('lab.n.divSum')} value={group(String(divisorSum(n)))} />
          <Big label={t('lab.n.totient')} value={group(String(totient(n)))} />
          {cls ? <Big label={t('lab.n.kind')} value={prime ? t('lab.isPrime') : t(`lab.n.class.${cls}`)} /> : null}
          <Big label={t('lab.n.list')} value={list.length > 120 ? `${list.slice(0, 120).join(', ')} …` : list.join(', ')} />
        </Out>
      ) : <Out error={ok ? t('lab.n.tooBig') : t('lab.n.badInt')} />}
    </>
  );
}

/** "2 mod 3, 3 mod 5, 2 mod 7" or "2 (mod 3); 3 (mod 5)" -> congruences. */
function parseCongruences(text: string): { a: bigint; m: bigint }[] | null {
  const parts = text.split(/[;,\n]/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length || parts.length > 12) return null;
  const out: { a: bigint; m: bigint }[] = [];
  for (const p of parts) {
    const m = /^(-?\d+)\s*(?:\(?\s*mod\s*|%|\(\s*mod\s*)(\d+)\s*\)?$/i.exec(p.replace(/≡/g, ' '));
    if (!m) return null;
    const mod = BigInt(m[2]);
    if (mod < 1n) return null;
    out.push({ a: BigInt(m[1]), m: mod });
  }
  return out;
}

function Congruence({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('2 mod 3, 3 mod 5, 2 mod 7');
  const list = parseCongruences(text);
  const sol = list ? crt(list) : null;
  return (
    <>
      <Field label={t('lab.n.congLabel')} value={text} onChangeText={setText} placeholder={t('lab.n.congHint')} digits editable={!free} invalid={!list && !!text.trim()} />
      {list && sol ? (
        <Out landKey={text.trim()} share={card(t('lab.n.congruence'), { label: t('lab.n.congLabel'), value: text.trim() }, { label: 'x', value: `${sol.x} (mod ${sol.modulus})` })}>
          <Big label="x" value={`x ≡ ${group(String(sol.x))} (mod ${group(String(sol.modulus))})`} />
          <Lines title={t('lab.working')} lines={sol.steps} />
        </Out>
      ) : list ? <Out error={t('lab.n.congNone')} /> : <Out error={t('lab.n.congBad')} />}
    </>
  );
}

function Bases({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('255');
  const [from, setFrom] = useState<number>(10);
  const [to, setTo] = useState<number>(2);
  const r = convertBase(text.trim(), from, to);
  return (
    <>
      <Field label={t('lab.n.value')} value={text} onChangeText={setText} autoCapitalize="characters" digits editable={!free} invalid={!r && !!text.trim()} />
      <Text variant="small" tone="soft" style={{ marginBottom: 4 }}>{t('lab.n.fromBase')}</Text>
      <Row style={{ marginBottom: 4 }}>{BASES.map((b) => <Pill key={b} label={String(b)} selected={from === b} onPress={() => !free && setFrom(b)} />)}</Row>
      <Text variant="small" tone="soft" style={{ marginBottom: 4 }}>{t('lab.n.toBase')}</Text>
      <Row style={{ marginBottom: 8 }}>{BASES.map((b) => <Pill key={b} label={String(b)} selected={to === b} onPress={() => !free && setTo(b)} />)}</Row>
      {r ? (
        <Out landKey={`${text}|${from}|${to}`} share={card(t('lab.n.base'), { label: `${t('lab.n.value')} (${from})`, value: text.trim() }, { label: `(${to})`, value: r.result })}>
          <Big label={`${t('lab.n.result')} (base ${to})`} value={r.result} />
          <Lines title={t('lab.working')} lines={r.steps} />
        </Out>
      ) : <Out error={t('lab.n.badInt')} />}
    </>
  );
}

function Roman({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('1994');
  const s = text.trim();
  const num = /^\d+$/.test(s) ? Number(s) : null;
  const asRoman = num !== null ? toRoman(num) : null;
  const asNum = num === null && s ? fromRoman(s) : null;
  const ok = asRoman !== null || asNum !== null;
  return (
    <>
      <Field label={t('lab.n.romanField')} value={text} onChangeText={setText} autoCapitalize="characters" digits editable={!free} invalid={!ok && !!s} />
      {ok ? (
        <Out landKey={s} share={card(t('lab.n.roman'), { label: t('lab.n.value'), value: s }, { label: t('lab.n.result'), value: asRoman ?? String(asNum) })}>
          <Big label={t('lab.n.result')} value={asRoman ?? String(asNum)} />
        </Out>
      ) : <Out error={t('lab.n.badRoman')} />}
    </>
  );
}

function Curious({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('27');
  const n = parseBig(text);
  const small = n !== null && n >= 1n && n <= 5000n ? Number(n) : null;
  const col = n !== null && n >= 1n ? collatz(n) : null;
  return (
    <>
      <Field label={t('lab.n.value')} value={text} onChangeText={setText} keyboardType="number-pad" digits editable={!free} invalid={!col} />
      {col && n !== null ? (
        <Out landKey={text.trim()} share={card(t('lab.n.curious'), { label: t('lab.n.value'), value: text.trim() }, { label: t('lab.n.collatz'), value: String(col.steps) }, [{ label: t('lab.n.peak'), value: String(col.peak) }])}>
          {small !== null ? <Big label={t('lab.n.fib', { n: small })} value={group(String(fibonacci(small)))} /> : null}
          <Big label={t('lab.n.collatz')} value={`${col.steps}`} />
          <Big label={t('lab.n.peak')} value={group(String(col.peak))} />
          <Big label={t('lab.n.digitSum')} value={String(digitSum(n))} />
          <Big label={t('lab.n.digitRoot')} value={String(digitalRoot(n))} />
          <Text variant="small" style={DIG} selectable>{col.path.slice(0, 40).join(' → ')}{col.truncated || col.path.length > 40 ? ' …' : ''}</Text>
        </Out>
      ) : <Out error={t('lab.n.badInt')} />}
    </>
  );
}

export function NumbersTool({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('gcd');
  const m: Mode = free ? 'gcd' : mode;
  return (
    <>
      {free ? null : (
        <Row style={{ marginBottom: 4 }}>
          {MODES.map((id) => <Pill key={id} label={t(`lab.n.${id}`)} selected={mode === id} onPress={() => setMode(id)} />)}
        </Row>
      )}
      {m === 'gcd' ? <Gcd free={free} /> : m === 'divisors' ? <Divisors free={free} /> : m === 'congruence' ? <Congruence free={free} /> : m === 'base' ? <Bases free={free} /> : m === 'roman' ? <Roman free={free} /> : <Curious free={free} />}
    </>
  );
}
