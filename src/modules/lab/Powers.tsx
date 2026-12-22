import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { parseNumber } from '../../engine/format';
import { compound, decay, doublingTime, lawsOfExponents, logExact, percentToRate, powerExact, scientific } from '../../engine/exponents';
import { Field, Pill, Row, Text } from '../../ui';
import { DIG, Lines, Out, card, useSyntax } from './kit';

type Mode = 'laws' | 'power' | 'log' | 'sci' | 'compound' | 'halflife';
const MODES: readonly Mode[] = ['laws', 'power', 'log', 'sci', 'compound', 'halflife'];
const PERIODS = [1, 12, 365, 'continuous'] as const;

function Big({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ marginBottom: 6 }}>
      <Text variant="small" tone="soft">{label}</Text>
      <Text variant="digitsSmall" style={DIG} selectable>{value}</Text>
    </View>
  );
}

const money = (x: number) => x.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }).replace(/,/g, '\u202f');

function Laws({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('(x^3 * x^-5)^2 / x^4');
  const r = lawsOfExponents(text);
  const lines = r ? r.steps.map((s) => `${t(`lab.p.law.${s.law}`)}: ${s.from} → ${s.to}`) : [];
  return (
    <>
      <Field label={t('lab.p.expr')} value={text} onChangeText={setText} digits editable={!free} invalid={!r && !!text.trim()} />
      {r ? (
        <Out landKey={text.trim()} share={card(t('lab.p.laws'), { label: t('lab.p.expr'), value: text.trim() }, { label: t('lab.p.simplified'), value: r.result })}>
          <Big label={t('lab.p.simplified')} value={r.result} />
          <Lines title={t('lab.working')} lines={lines} />
        </Out>
      ) : <Out error={t('lab.p.badExpr')} />}
    </>
  );
}

function Power({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [b, setB] = useState('8');
  const [e, setE] = useState('2/3');
  const base = parseNumber(b, syntax);
  const exp = parseNumber(e, syntax);
  const r = base && exp ? powerExact(base, exp) : null;
  return (
    <>
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Field flex={1} label={t('lab.p.base')} value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!base} />
        <Field flex={1} label={t('lab.p.exponent')} value={e} onChangeText={setE} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!exp} />
      </View>
      {r && r.kind !== 'undefined' ? (
        <Out landKey={`${b}|${e}`} share={card(t('lab.p.power'), { label: `${t('lab.p.base')}^${t('lab.p.exponent')}`, value: `${b.trim()}^(${e.trim()})` }, { label: t('lab.p.value'), value: r.text })}>
          <Big label={t('lab.p.value')} value={r.text} />
          {r.kind !== 'approx' ? <Big label="≈" value={Number.isFinite(r.approx) ? String(Number(r.approx.toPrecision(12))) : '∞'} /> : null}
          <Lines title={t('lab.working')} lines={r.steps} />
        </Out>
      ) : <Out error={r ? t('lab.p.undefined') : t('lab.badNumber2')} />}
    </>
  );
}

function Log({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [v, setV] = useState('1024');
  const [b, setB] = useState('2');
  const value = parseNumber(v, syntax);
  const base = parseNumber(b, syntax);
  const r = value && base ? logExact(value, base) : null;
  return (
    <>
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Field flex={1} label={t('lab.p.logOf')} value={v} onChangeText={setV} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!value} />
        <Field flex={1} label={t('lab.p.logBase')} value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!base} />
      </View>
      {r && r.kind !== 'undefined' ? (
        <Out landKey={`${v}|${b}`} share={card(t('lab.p.log'), { label: t('lab.p.logOf'), value: `log base ${b.trim()} of ${v.trim()}` }, { label: t('lab.p.value'), value: r.text })}>
          <Big label={`log₍${b.trim()}₎(${v.trim()})`} value={r.text} />
          <Lines title={t('lab.working')} lines={r.steps} />
        </Out>
      ) : <Out error={r ? t('lab.p.undefined') : t('lab.badNumber2')} />}
    </>
  );
}

function Sci({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('0.00045');
  const r = scientific(text);
  return (
    <>
      <Field label={t('lab.n.value')} value={text} onChangeText={setText} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!r && !!text.trim()} />
      {r ? (
        <Out landKey={text.trim()} share={card(t('lab.p.sci'), { label: t('lab.n.value'), value: text.trim() }, { label: t('lab.p.sciWord'), value: r.text })}>
          <Big label={t('lab.p.sciWord')} value={r.text} />
          <Big label={t('lab.p.engineering')} value={r.engineering} />
          {r.plain ? <Big label={t('lab.p.plain')} value={r.plain.length > 60 ? `${r.plain.slice(0, 60)}…` : r.plain} /> : null}
          <Big label={t('lab.p.sigFigs')} value={String(r.sigFigs)} />
        </Out>
      ) : <Out error={t('lab.badNumber2')} />}
    </>
  );
}

function Compound({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [p, setP] = useState('1000');
  const [rate, setRate] = useState('5');
  const [years, setYears] = useState('10');
  const [n, setN] = useState<(typeof PERIODS)[number]>(12);
  const principal = parseNumber(p, syntax);
  const rr = percentToRate(rate.replace(',', '.'));
  const y = parseNumber(years, syntax);
  const res = principal && rr && y && principal.sign() > 0 ? compound({ principal, rate: rr, n, years: y.toNumber() }) : null;
  const dbl = rr ? doublingTime(rr) : null;
  const label = (x: (typeof PERIODS)[number]) => t(`lab.p.per.${x}`);
  return (
    <>
      <Field label={t('lab.p.start')} value={p} onChangeText={setP} keyboardType="decimal-pad" digits editable={!free} invalid={!principal} />
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Field flex={1} label={t('lab.p.rate')} value={rate} onChangeText={setRate} keyboardType="decimal-pad" digits editable={!free} invalid={!rr} />
        <Field flex={1} label={t('lab.p.years')} value={years} onChangeText={setYears} keyboardType="decimal-pad" digits editable={!free} invalid={!y} />
      </View>
      <Row style={{ marginBottom: 8 }}>{PERIODS.map((x) => <Pill key={String(x)} label={label(x)} selected={n === x} onPress={() => !free && setN(x)} />)}</Row>
      {res ? (
        <Out landKey={`${p}|${rate}|${years}|${n}`} share={card(t('lab.p.compound'), { label: t('lab.p.start'), value: `${p.trim()} · ${rate.trim()}% · ${years.trim()}` }, { label: t('lab.p.endValue'), value: money(res.value) }, [{ label: t('lab.p.interest'), value: money(res.interest) }])}>
          <Big label={t('lab.p.endValue')} value={money(res.value)} />
          <Big label={t('lab.p.interest')} value={money(res.interest)} />
          {dbl ? <Big label={t('lab.p.doubling')} value={`${dbl.years.toFixed(1)} · ${t('lab.p.rule72', { y: dbl.rule72.toFixed(1) })}`} /> : null}
          <Lines title={t('lab.working')} lines={res.steps} />
        </Out>
      ) : <Out error={t('lab.badNumber2')} />}
    </>
  );
}

function HalfLife({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [a, setA] = useState('100');
  const [h, setH] = useState('5730');
  const [tm, setT] = useState('10000');
  const amount = parseNumber(a, syntax);
  const half = parseNumber(h, syntax);
  const time = parseNumber(tm, syntax);
  const r = amount && half && time && half.sign() > 0 ? decay(amount, half, time) : null;
  return (
    <>
      <Field label={t('lab.p.amount')} value={a} onChangeText={setA} keyboardType="decimal-pad" digits editable={!free} invalid={!amount} />
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Field flex={1} label={t('lab.p.halfLife')} value={h} onChangeText={setH} keyboardType="decimal-pad" digits editable={!free} invalid={!half || half.sign() <= 0} />
        <Field flex={1} label={t('lab.p.time')} value={tm} onChangeText={setT} keyboardType="decimal-pad" digits editable={!free} invalid={!time} />
      </View>
      {r ? (
        <Out landKey={`${a}|${h}|${tm}`} share={card(t('lab.p.halflife'), { label: t('lab.p.amount'), value: a.trim() }, { label: t('lab.p.left'), value: String(Number(r.amount.toPrecision(8))) }, [{ label: t('lab.p.halfLife'), value: h.trim() }])}>
          <Big label={t('lab.p.left')} value={String(Number(r.amount.toPrecision(8)))} />
          <Big label={t('lab.p.fraction')} value={`${(r.fractionRemaining * 100).toFixed(3)}%`} />
          <Big label={t('lab.p.halfLives')} value={String(Number(r.halfLives.toPrecision(6)))} />
          <Lines title={t('lab.working')} lines={r.steps} />
        </Out>
      ) : <Out error={t('lab.badNumber2')} />}
    </>
  );
}

export function PowersTool({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('laws');
  const m: Mode = free ? 'laws' : mode;
  return (
    <>
      {free ? null : (
        <Row style={{ marginBottom: 4 }}>
          {MODES.map((id) => <Pill key={id} label={t(`lab.p.${id === 'halflife' ? 'halflife' : id}`)} selected={mode === id} onPress={() => setMode(id)} />)}
        </Row>
      )}
      {m === 'laws' ? <Laws free={free} /> : m === 'power' ? <Power free={free} /> : m === 'log' ? <Log free={free} /> : m === 'sci' ? <Sci free={free} /> : m === 'compound' ? <Compound free={free} /> : <HalfLife free={free} />}
    </>
  );
}
