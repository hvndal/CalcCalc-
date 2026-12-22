import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { parseNumber } from '../../engine/format';
import {
  criticalPoints, definiteIntegral, differentiate, evalExpr, formatExpr, gradient, integrate, limit, maclaurin, newton, nthDerivative, parseExpr, riemann, solveEquation, taylor,
  type Expr, type Step,
} from '../../engine/calculus';
import { Field, Pill, Row, Text } from '../../ui';
import { DIG, Lines, Out, card, useSyntax } from './kit';

type Mode = 'derivative' | 'integral' | 'definite' | 'limit' | 'series' | 'partial' | 'extrema' | 'roots' | 'riemann';
const MODES: readonly Mode[] = ['derivative', 'integral', 'definite', 'limit', 'series', 'partial', 'extrema', 'roots', 'riemann'];

function Big({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ marginBottom: 6 }}>
      <Text variant="small" tone="soft">{label}</Text>
      <Text variant="digitsSmall" style={DIG} selectable>{value}</Text>
    </View>
  );
}

/** The engine's prose steps are English, so away from English only the maths in them is shown. */
function useProse() {
  const { i18n } = useTranslation();
  return i18n.language.toLowerCase().startsWith('en');
}

function ruleLines(steps: readonly Step[], tr: (k: string) => string): string[] {
  return steps.map((s) => `${tr(`lab.f.rule.${s.rule}`)}:  ${s.from}  →  ${s.to}`);
}

function FnField({ value, onChange, free, vars = ['x'], label }: { value: string; onChange: (s: string) => void; free?: boolean; vars?: string[]; label: string }) {
  const e = parseExpr(value, vars);
  return <Field label={label} value={value} onChangeText={onChange} placeholder="x^2 sin(x)" digits editable={!free} invalid={!e && !!value.trim()} />;
}

function Derivative({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('x^2 sin(x)');
  const [order, setOrder] = useState(1);
  const e = parseExpr(text);
  const d = e ? (order === 1 ? differentiate(e) : nthDerivative(e, order)) : null;
  return (
    <>
      <FnField label={t('lab.f.fn')} value={text} onChange={setText} free={free} />
      <Row style={{ marginBottom: 8 }}>
        {[1, 2, 3].map((n) => <Pill key={n} label={n === 1 ? "f′" : n === 2 ? "f″" : "f‴"} selected={order === n} onPress={() => !free && setOrder(n)} />)}
      </Row>
      {d ? (
        <Out landKey={`${text}|${order}`} share={card(t('lab.derivative'), { label: 'f(x)', value: text.trim() }, { label: `f${order === 1 ? '′' : order === 2 ? '″' : '‴'}(x)`, value: formatExpr(d.result) })}>
          <Big label={`f${order === 1 ? '′' : order === 2 ? '″' : '‴'}(x)`} value={formatExpr(d.result)} />
          <Lines title={t('lab.working')} lines={ruleLines(d.steps, t)} max={16} />
        </Out>
      ) : <Out error={t('lab.f.bad')} />}
    </>
  );
}

function Integral({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('x e^x');
  const e = parseExpr(text);
  const r = e ? integrate(e) : null;
  return (
    <>
      <FnField label={t('lab.f.fn')} value={text} onChange={setText} free={free} />
      {r ? (
        <Out landKey={text.trim()} share={card(t('lab.integral'), { label: 'f(x)', value: text.trim() }, { label: '∫ f dx', value: `${formatExpr(r.result)} + C` })}>
          <Big label="∫ f(x) dx" value={`${formatExpr(r.result)} + C`} />
          <Lines title={t('lab.working')} lines={ruleLines(r.steps, t)} max={16} />
        </Out>
      ) : <Out error={e ? t('lab.f.noIntegral') : t('lab.f.bad')} />}
    </>
  );
}

function Definite({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const prose = useProse();
  const [text, setText] = useState('sin(x)');
  const [a, setA] = useState('0');
  const [b, setB] = useState('3.14159');
  const e = parseExpr(text);
  const lo = parseNumber(a, syntax), hi = parseNumber(b, syntax);
  const r = e && lo && hi ? definiteIntegral(e, lo, hi) : null;
  return (
    <>
      <FnField label={t('lab.f.fn')} value={text} onChange={setText} free={free} />
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Field flex={1} label={t('lab.from')} value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!lo} />
        <Field flex={1} label={t('lab.to')} value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!hi} />
      </View>
      {r ? (
        <Out landKey={`${text}|${a}|${b}`} share={card(t('lab.definite'), { label: `${a.trim()} → ${b.trim()}`, value: text.trim() }, { label: t('lab.value'), value: r.exact ? r.exact.toString() : String(Number(r.approx.toPrecision(10))) })}>
          <Big label={t('lab.value')} value={r.exactText ?? (r.exact ? r.exact.toString() : String(Number(r.approx.toPrecision(10))))} />
          <Big label="≈" value={String(Number(r.approx.toPrecision(10)))} />
          {r.improper ? <Text variant="small" tone="soft">{t('lab.f.improper')}</Text> : null}
          <Lines title={t('lab.working')} lines={prose ? r.steps : r.steps.filter((s) => /[=∫≈]/.test(s))} max={10} />
        </Out>
      ) : <Out error={t('lab.f.bad')} />}
    </>
  );
}

function Limit({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const prose = useProse();
  const [text, setText] = useState('sin(x)/x');
  const [at, setAt] = useState('0');
  const [side, setSide] = useState<'both' | 'left' | 'right'>('both');
  const e = parseExpr(text);
  const s = at.trim().toLowerCase();
  const point = s === 'inf' || s === '∞' || s === 'oo' ? 'inf' : s === '-inf' || s === '-∞' ? '-inf' : parseNumber(at, syntax);
  const r = e && point ? limit(e, point as never, side) : null;
  const shown = r ? (r.kind === 'inf' ? '∞' : r.kind === '-inf' ? '−∞' : r.kind === 'dne' ? t('lab.f.dne') : r.exactText ?? (r.value ? r.value.toString() : String(Number((r.approx ?? NaN).toPrecision(10))))) : '';
  return (
    <>
      <FnField label={t('lab.f.fn')} value={text} onChange={setText} free={free} />
      <Field label={t('lab.f.approaches')} value={at} onChangeText={setAt} placeholder="0, 2, inf" digits editable={!free} invalid={!point} />
      <Row style={{ marginBottom: 8 }}>
        {(['both', 'left', 'right'] as const).map((x) => <Pill key={x} label={t(`lab.f.side.${x}`)} selected={side === x} onPress={() => !free && setSide(x)} />)}
      </Row>
      {r ? (
        <Out landKey={`${text}|${at}|${side}`} share={card(t('lab.f.limit'), { label: `x → ${at.trim()}`, value: text.trim() }, { label: 'lim', value: shown })}>
          <Big label={`lim x→${at.trim()}`} value={shown} />
          <Lines title={t('lab.working')} lines={prose ? r.steps : []} max={10} />
        </Out>
      ) : <Out error={t('lab.f.bad')} />}
    </>
  );
}

function Series({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [text, setText] = useState('e^x');
  const [center, setCenter] = useState('0');
  const [n, setN] = useState(5);
  const e = parseExpr(text);
  const c = parseNumber(center, syntax);
  const s = e && c ? (c.sign() === 0 ? maclaurin(e, n) : taylor(e, c, n)) : null;
  const probe = c ? c.toNumber() + 0.5 : 0.5;
  const exactV = e && s ? evalExpr(e, { x: probe }) : NaN;
  const approxV = e && s ? s.terms.reduce((sum, term) => sum + term.coeff.toNumber() * (probe - (c ? c.toNumber() : 0)) ** term.power, 0) : NaN;
  return (
    <>
      <FnField label={t('lab.f.fn')} value={text} onChange={setText} free={free} />
      <Field label={t('lab.f.center')} value={center} onChangeText={setCenter} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!c} />
      <Row style={{ marginBottom: 8 }}>
        {[3, 5, 7, 9].map((d) => <Pill key={d} label={`n=${d}`} selected={n === d} onPress={() => !free && setN(d)} />)}
      </Row>
      {s ? (
        <Out landKey={`${text}|${center}|${n}`} share={card(t('lab.f.series'), { label: 'f(x)', value: text.trim() }, { label: `n=${n}`, value: s.text })}>
          <Big label={c && c.sign() === 0 ? t('lab.f.maclaurin') : t('lab.f.taylor')} value={s.text} />
          {Number.isFinite(exactV) ? <Big label={`x = ${Number(probe.toPrecision(4))}`} value={`${Number(approxV.toPrecision(8))}  vs  ${Number(exactV.toPrecision(8))}`} /> : null}
        </Out>
      ) : <Out error={t('lab.f.bad')} />}
    </>
  );
}

function Partial({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('x^2 y + sin(x y)');
  const e: Expr | null = parseExpr(text, ['x', 'y']);
  const g = e ? gradient(e, ['x', 'y']) : null;
  return (
    <>
      <FnField label="f(x, y)" value={text} onChange={setText} free={free} vars={['x', 'y']} />
      {g ? (
        <Out landKey={text.trim()} share={card(t('lab.f.partial'), { label: 'f(x, y)', value: text.trim() }, { label: '∂f/∂x', value: formatExpr(g[0].result) }, [{ label: '∂f/∂y', value: formatExpr(g[1].result) }])}>
          {g.map((p) => <Big key={p.variable} label={`∂f/∂${p.variable}`} value={formatExpr(p.result)} />)}
          <Lines title={t('lab.working')} lines={ruleLines(g[0].steps, t)} max={8} />
        </Out>
      ) : <Out error={t('lab.f.bad')} />}
    </>
  );
}


const num = (x: number) => String(Number(x.toPrecision(8)));

function Interval({ lo, hi, setLo, setHi, free }: { lo: string; hi: string; setLo: (s: string) => void; setHi: (s: string) => void; free?: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', columnGap: 12 }}>
      <Field flex={1} label={t('lab.from')} value={lo} onChangeText={setLo} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!Number.isFinite(Number(lo))} />
      <Field flex={1} label={t('lab.to')} value={hi} onChangeText={setHi} keyboardType="numbers-and-punctuation" digits editable={!free} invalid={!Number.isFinite(Number(hi))} />
    </View>
  );
}

function Extrema({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('x^3 - 3x');
  const [lo, setLo] = useState('-3');
  const [hi, setHi] = useState('3');
  const e = parseExpr(text);
  const a = Number(lo), b = Number(hi);
  const pts = e && Number.isFinite(a) && Number.isFinite(b) && a < b ? criticalPoints(e, a, b) : null;
  return (
    <>
      <FnField label={t('lab.f.fn')} value={text} onChange={setText} free={free} />
      <Interval lo={lo} hi={hi} setLo={setLo} setHi={setHi} free={free} />
      {pts ? (
        <Out landKey={`${text}|${lo}|${hi}`} share={card(t('lab.f.extrema'), { label: 'f(x)', value: text.trim() }, { label: t('lab.f.points'), value: pts.map((p) => `(${num(p.x)}, ${num(p.y)})`).join('  ') || '—' })}>
          {pts.length === 0 ? <Text variant="small" tone="soft">{t('lab.f.none')}</Text> : null}
          {pts.map((p, i) => <Big key={i} label={t(`lab.f.kind.${p.kind}`)} value={`x = ${num(p.x)}   f = ${num(p.y)}`} />)}
        </Out>
      ) : <Out error={t('lab.f.bad')} />}
    </>
  );
}

function Roots({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('cos(x) - x');
  const [lo, setLo] = useState('-3');
  const [hi, setHi] = useState('3');
  const e = parseExpr(text);
  const a = Number(lo), b = Number(hi);
  const roots = e && Number.isFinite(a) && Number.isFinite(b) && a < b ? solveEquation(e, a, b) : null;
  const path = e && roots && roots.length ? newton(e, roots[0] + 0.7, 6) : null;
  return (
    <>
      <FnField label={t('lab.f.fnZero')} value={text} onChange={setText} free={free} />
      <Interval lo={lo} hi={hi} setLo={setLo} setHi={setHi} free={free} />
      {roots ? (
        <Out landKey={`${text}|${lo}|${hi}`} share={card(t('lab.f.roots'), { label: 'f(x) = 0', value: text.trim() }, { label: 'x', value: roots.map(num).join(', ') || '—' })}>
          {roots.length === 0 ? <Text variant="small" tone="soft">{t('lab.f.none')}</Text> : roots.map((r, i) => <Big key={i} label={`x${roots.length > 1 ? i + 1 : ''}`} value={num(r)} />)}
          {path ? <Lines title={t('lab.f.newton')} lines={path.iterations.map((it, i) => `${i}:  x = ${num(it.x)}   f = ${num(it.fx)}`)} max={8} /> : null}
        </Out>
      ) : <Out error={t('lab.f.bad')} />}
    </>
  );
}

const SUMS = ['left', 'right', 'mid', 'trap', 'simpson'] as const;
function Riemann({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('x^2');
  const [lo, setLo] = useState('0');
  const [hi, setHi] = useState('2');
  const [n, setN] = useState(8);
  const e = parseExpr(text);
  const a = Number(lo), b = Number(hi);
  const ok = e && Number.isFinite(a) && Number.isFinite(b) && a < b;
  return (
    <>
      <FnField label={t('lab.f.fn')} value={text} onChange={setText} free={free} />
      <Interval lo={lo} hi={hi} setLo={setLo} setHi={setHi} free={free} />
      <Row style={{ marginBottom: 8 }}>{[4, 8, 20, 100].map((d) => <Pill key={d} label={`n=${d}`} selected={n === d} onPress={() => !free && setN(d)} />)}</Row>
      {ok ? (
        <Out landKey={`${text}|${lo}|${hi}|${n}`} share={card(t('lab.f.riemann'), { label: `${lo.trim()} → ${hi.trim()}`, value: text.trim() }, { label: `n=${n}`, value: num(riemann(e, a, b, n, 'simpson').value) })}>
          {SUMS.map((k) => <Big key={k} label={t(`lab.f.sum.${k}`)} value={num(riemann(e, a, b, n, k).value)} />)}
        </Out>
      ) : <Out error={t('lab.f.bad')} />}
    </>
  );
}

export function FunctionsTool({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('derivative');
  const m: Mode = free ? 'derivative' : mode;
  const label = (id: Mode) => (id === 'derivative' || id === 'integral' || id === 'definite' ? t(`lab.${id}`) : t(`lab.f.${id}`));
  return (
    <>
      {free ? null : <Row style={{ marginBottom: 4 }}>{MODES.map((id) => <Pill key={id} label={label(id)} selected={mode === id} onPress={() => setMode(id)} />)}</Row>}
      {m === 'derivative' ? <Derivative free={free} /> : m === 'integral' ? <Integral free={free} /> : m === 'definite' ? <Definite free={free} /> : m === 'limit' ? <Limit free={free} /> : m === 'series' ? <Series free={free} /> : m === 'partial' ? <Partial free={free} /> : m === 'extrema' ? <Extrema free={free} /> : m === 'roots' ? <Roots free={free} /> : <Riemann free={free} />}
    </>
  );
}
