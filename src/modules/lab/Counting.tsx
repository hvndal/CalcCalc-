import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { parseNumber } from '../../engine/format';
import type { Rat } from '../../engine/rat';
import {
  arithmetic, binomialCdfAtLeast, binomialCdfAtMost, binomialExpand, binomialPmf, atLeastOne, birthday, detectSequence, factorial,
  geometric, geometricInfinite, nCr, nCrRep, nPr, nPrRep,
} from '../../engine/counting';
import { Field, Pill, Row, Text } from '../../ui';
import { DIG, Lines, Out, card, useSyntax } from './kit';

type Mode = 'arrange' | 'chance' | 'birthday' | 'arithmetic' | 'geometric' | 'pattern' | 'expand';
const MODES: readonly Mode[] = ['arrange', 'chance', 'birthday', 'arithmetic', 'geometric', 'pattern', 'expand'];

const group = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
const big = (v: bigint | null) => (v === null ? '—' : v.toString().length > 48 ? `${v.toString().slice(0, 12)}… (${v.toString().length})` : group(v.toString()));
/** An exact probability as a percentage, with the fraction when it is short. */
const prob = (r: Rat | null): string => {
  if (!r) return '—';
  const pct = r.toNumber() * 100;
  const shown = pct === 0 ? '0%' : pct === 100 ? '100%' : pct < 0.001 ? `${pct.toExponential(3)}%` : `${Number(pct.toPrecision(6))}%`;
  const frac = r.toString();
  return frac.length <= 22 && r.d !== 1n ? `${shown} = ${frac}` : shown;
};
const int = (text: string): number | null => (/^\d{1,5}$/.test(text.trim()) ? Number(text.trim()) : null);

function Big({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ marginBottom: 6 }}>
      <Text variant="small" tone="soft">{label}</Text>
      <Text variant="digitsSmall" style={DIG} selectable>{value}</Text>
    </View>
  );
}

function Arrange({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [n, setN] = useState('52');
  const [r, setR] = useState('5');
  const nn = int(n), rr = int(r);
  const ok = nn !== null && rr !== null && rr <= nn;
  return (
    <>
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Field flex={1} label={t('lab.c.n')} value={n} onChangeText={setN} keyboardType="number-pad" digits editable={!free} invalid={nn === null} />
        <Field flex={1} label={t('lab.c.r')} value={r} onChangeText={setR} keyboardType="number-pad" digits editable={!free} invalid={rr === null || (nn !== null && rr > nn)} />
      </View>
      {ok ? (
        <Out landKey={`${n}|${r}`} share={card(t('lab.c.arrange'), { label: 'n, r', value: `${nn}, ${rr}` }, { label: t('lab.c.unordered'), value: String(nCr(nn, rr)) }, [{ label: t('lab.c.ordered'), value: String(nPr(nn, rr)) }])}>
          <Big label={`${t('lab.c.unordered')}  C(${nn},${rr})`} value={big(nCr(nn, rr))} />
          <Big label={`${t('lab.c.ordered')}  P(${nn},${rr})`} value={big(nPr(nn, rr))} />
          <Big label={t('lab.c.unorderedRep')} value={big(nCrRep(nn, rr))} />
          <Big label={`${t('lab.c.orderedRep')}  ${nn}^${rr}`} value={big(nPrRep(nn, rr))} />
          <Big label={`${nn}!`} value={big(factorial(nn))} />
        </Out>
      ) : <Out error={t('lab.c.badCount')} />}
    </>
  );
}

function Chance({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [n, setN] = useState('10');
  const [k, setK] = useState('3');
  const [p, setP] = useState('1/6');
  const nn = int(n), kk = int(k);
  let pr = parseNumber(p.replace('%', ''), syntax);
  if (pr && p.includes('%')) pr = pr.div(parseNumber('100', syntax)!);
  const valid = nn !== null && kk !== null && kk <= nn && pr !== null && pr.sign() >= 0 && pr.lte(parseNumber('1', syntax)!);
  const exact = valid ? binomialPmf(nn, kk, pr!) : null;
  return (
    <>
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Field flex={1} label={t('lab.c.trials')} value={n} onChangeText={setN} keyboardType="number-pad" digits editable={!free} invalid={nn === null} />
        <Field flex={1} label={t('lab.c.successes')} value={k} onChangeText={setK} keyboardType="number-pad" digits editable={!free} invalid={kk === null || (nn !== null && kk > nn)} />
      </View>
      <Field label={t('lab.c.p')} value={p} onChangeText={setP} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!pr} />
      {valid && exact ? (
        <Out landKey={`${n}|${k}|${p}`} share={card(t('lab.c.chance'), { label: `${t('lab.c.trials')}, ${t('lab.c.successes')}`, value: `${nn}, ${kk}` }, { label: t('lab.c.exactly'), value: prob(exact) })}>
          <Big label={t('lab.c.exactly')} value={prob(exact)} />
          <Big label={t('lab.c.atMost')} value={prob(binomialCdfAtMost(nn!, kk!, pr!))} />
          <Big label={t('lab.c.atLeast')} value={prob(binomialCdfAtLeast(nn!, kk!, pr!))} />
          <Big label={t('lab.c.atLeastOne')} value={prob(atLeastOne(pr!, nn!))} />
        </Out>
      ) : <Out error={t('lab.c.badChance')} />}
    </>
  );
}

function Birthday({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [n, setN] = useState('23');
  const nn = int(n);
  const r = nn !== null && nn >= 1 ? birthday(nn) : null;
  return (
    <>
      <Field label={t('lab.c.people')} value={n} onChangeText={setN} keyboardType="number-pad" digits editable={!free} invalid={!r} />
      {r ? (
        <Out landKey={n.trim()} share={card(t('lab.c.birthday'), { label: t('lab.c.people'), value: n.trim() }, { label: t('lab.c.sameDay'), value: prob(r) })}>
          <Big label={t('lab.c.sameDay')} value={prob(r)} />
        </Out>
      ) : <Out error={t('lab.c.badCount')} />}
    </>
  );
}

function Series({ geo, free }: { geo: boolean; free?: boolean }) {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [a1, setA1] = useState('3');
  const [d, setD] = useState(geo ? '2' : '4');
  const [n, setN] = useState('10');
  const first = parseNumber(a1, syntax), step = parseNumber(d, syntax), nn = int(n);
  const res = first && step && nn !== null && nn >= 1 ? (geo ? geometric({ a1: first, r: step, n: nn }) : arithmetic({ a1: first, d: step, n: nn })) : null;
  const inf = geo && first && step ? geometricInfinite(first, step) : null;
  return (
    <>
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Field flex={1} label={t('lab.c.first')} value={a1} onChangeText={setA1} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!first} />
        <Field flex={1} label={t(geo ? 'lab.c.ratio' : 'lab.c.diff')} value={d} onChangeText={setD} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!step} />
        <Field flex={1} label={t('lab.c.termNo')} value={n} onChangeText={setN} keyboardType="number-pad" digits editable={!free} invalid={nn === null || nn < 1} />
      </View>
      {res ? (
        <Out landKey={`${geo}|${a1}|${d}|${n}`} share={card(t(geo ? 'lab.c.geometric' : 'lab.c.arithmetic'), { label: t('lab.c.first'), value: `${a1.trim()}, ${d.trim()}, ${n.trim()}` }, { label: t('lab.c.nth'), value: res.nth.toString() }, [{ label: t('lab.c.sum'), value: res.sum.toString() }])}>
          <Big label={t('lab.c.nth', { n: nn })} value={res.nth.toString()} />
          <Big label={t('lab.c.sum', { n: nn })} value={res.sum.toString()} />
          {inf ? <Big label={t('lab.c.infinite')} value={inf.toString()} /> : null}
          <Big label={t('lab.c.formula')} value={res.formula} />
          <Lines title={t('lab.working')} lines={res.steps} />
        </Out>
      ) : <Out error={t('lab.badNumber2')} />}
    </>
  );
}

function Pattern({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [text, setText] = useState('2, 6, 18, 54');
  const vals = text.split(/[,;]/).map((s) => parseNumber(s.trim(), syntax));
  const good = vals.length >= 3 && vals.every((v): v is Rat => v !== null);
  const g = good ? detectSequence(vals as Rat[]) : null;
  return (
    <>
      <Field label={t('lab.c.terms')} value={text} onChangeText={setText} digits editable={!free} invalid={!good && !!text.trim()} />
      {g ? (
        <Out landKey={text.trim()} share={card(t('lab.c.pattern'), { label: t('lab.c.terms'), value: text.trim() }, { label: t('lab.c.next'), value: g.next.map(String).join(', ') }, [{ label: t('lab.c.formula'), value: g.formula }])}>
          <Big label={t('lab.c.next')} value={g.next.map(String).join(', ')} />
          <Big label={t('lab.c.formula')} value={g.formula} />
          <Lines title={t('lab.working')} lines={g.steps} />
        </Out>
      ) : <Out error={t('lab.c.noPattern')} />}
    </>
  );
}

function Expand({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [a, setA] = useState('2');
  const [b, setB] = useState('3');
  const [n, setN] = useState('4');
  const ra = parseNumber(a, syntax), rb = parseNumber(b, syntax), nn = int(n);
  const r = ra && rb && nn !== null && nn <= 60 ? binomialExpand(ra, rb, nn) : null;
  return (
    <>
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Field flex={1} label={t('lab.c.coefA')} value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!ra} />
        <Field flex={1} label={t('lab.c.coefB')} value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!rb} />
        <Field flex={1} label={t('lab.c.power')} value={n} onChangeText={setN} keyboardType="number-pad" digits editable={!free} invalid={nn === null || nn > 60} />
      </View>
      {r ? (
        <Out landKey={`${a}|${b}|${n}`} share={card(t('lab.c.expand'), { label: t('lab.c.coefA'), value: `(${a.trim()}x + ${b.trim()})^${n.trim()}` }, { label: t('lab.c.expanded'), value: r.text })}>
          <Big label={`(${a.trim()}x + ${b.trim()})^${n.trim()}`} value={r.text} />
          <Lines title={t('lab.working')} lines={r.steps} />
        </Out>
      ) : <Out error={t('lab.badNumber2')} />}
    </>
  );
}

export function CountingTool({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('arrange');
  const m: Mode = free ? 'arrange' : mode;
  return (
    <>
      {free ? null : (
        <Row style={{ marginBottom: 4 }}>
          {MODES.map((id) => <Pill key={id} label={t(`lab.c.${id}`)} selected={mode === id} onPress={() => setMode(id)} />)}
        </Row>
      )}
      {m === 'arrange' ? <Arrange free={free} /> : m === 'chance' ? <Chance free={free} /> : m === 'birthday' ? <Birthday free={free} /> : m === 'arithmetic' ? <Series geo={false} free={free} /> : m === 'geometric' ? <Series geo free={free} /> : m === 'pattern' ? <Pattern free={free} /> : <Expand free={free} />}
    </>
  );
}
