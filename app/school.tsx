import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatValue } from '../src/engine/format';
import { Rat } from '../src/engine/rat';
import { fractionSteps, type Frac, type FracStep } from '../src/engine/school';
import { parseWhole } from '../src/features/school';
import { geometry } from '../src/design/tokens';
import { shotEnum, shotFraction } from '../src/shot/params';
import { parseBinaryExample, parseFractionText, type ModuleExample } from '../src/modules/examples';
import type { ShareCard } from '../src/features/share';
import { Card, DecimalView, Pill, ResultLand, Row, Screen, ShareLink, Text, useTheme, withTool } from '../src/ui';
import { Cancel } from '../src/ui/Cancel';
import { ExactView, FracStack } from '../src/ui/Fraction';

const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;
type Op = '+' | '-' | '×' | '÷';
const OPS: { op: Op; label: string; a11y: string }[] = [
  { op: '+', label: '+', a11y: '+' },
  { op: '-', label: '−', a11y: '−' },
  { op: '×', label: '×', a11y: '×' },
  { op: '÷', label: '÷', a11y: '÷' },
];

/** A fraction typed as two stacked boxes. */
function FracInput({ num, den, onNum, onDen, topLabel, bottomLabel, invalid }: { num: string; den: string; onNum: (s: string) => void; onDen: (s: string) => void; topLabel: string; bottomLabel: string; invalid: boolean }) {
  const { t: th } = useTheme();
  const box = {
    width: 84,
    minHeight: geometry.hit,
    borderWidth: geometry.border,
    borderColor: invalid ? th.dangerInk : th.border,
    backgroundColor: th.surface,
    color: th.ink,
    textAlign: 'center' as const,
    fontFamily: 'CourierPrime_700Bold',
    fontSize: 22,
  };
  return (
    <View style={{ alignItems: 'center' }}>
      <TextInput value={num} onChangeText={onNum} keyboardType="numbers-and-punctuation" accessibilityLabel={topLabel} style={box} autoCorrect={false} />
      <View style={{ width: 84, height: 3, backgroundColor: th.ink, marginVertical: 4 }} />
      <TextInput value={den} onChangeText={onDen} keyboardType="numbers-and-punctuation" accessibilityLabel={bottomLabel} style={box} autoCorrect={false} />
    </View>
  );
}

const fr = (f: Frac, size = 26) => <FracStack num={String(f.num)} den={String(f.den)} size={size} />;
const sym = (s: string) => <Text variant="h2" style={[DIG, { marginHorizontal: 6 }]}>{s}</Text>;

function StepRow({ i, step }: { i: number; step: FracStep }) {
  const { t } = useTranslation();
  const row = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 6 } as const;
  let text: string;
  let body: React.ReactNode;
  switch (step.kind) {
    case 'lcd':
      text = t('school.step.lcd', { a: String(step.dens[0]), b: String(step.dens[1]), lcd: String(step.lcd) });
      body = null;
      break;
    case 'convert':
      text = t('school.step.convert', { factor: String(step.factor) });
      body = <View style={row}>{fr(step.from)}{sym('=')}{fr(step.to)}</View>;
      break;
    case 'flip':
      text = t('school.step.flip');
      body = <View style={row}>{fr(step.from)}{sym('→')}{fr(step.to)}</View>;
      break;
    case 'combine':
      text = t(step.op === '+' ? 'school.step.add' : step.op === '-' ? 'school.step.sub' : 'school.step.mul');
      body = (
        <View style={row}>
          {fr(step.left)}{sym(step.op === '-' ? '−' : step.op)}{fr(step.right)}{sym('=')}{fr(step.result)}
        </View>
      );
      break;
    case 'simplify':
      text = t('school.step.simplify', { gcd: String(step.gcd) });
      // the engine decided this reduces; the picture only shows it (factor, pair, cross out, close up)
      body = <Cancel from={step.from} gcd={step.gcd} to={step.to} />;
      break;
    case 'mixed':
      text = t('school.step.mixed');
      body = (
        <View style={row}>
          <Text variant="h2" style={DIG}>{String(step.whole)}</Text>
          {fr({ num: step.num, den: step.den })}
        </View>
      );
      break;
  }
  return (
    <View style={{ marginBottom: 14 }}>
      <Text variant="body">{i + 1}. {text}</Text>
      {body}
    </View>
  );
}

function School() {
  const { t } = useTranslation();
  const { fill, t: th } = useTheme();
  const [an, setAn] = useState(shotFraction('a', ['3', '4'])[0]);
  const [ad, setAd] = useState(shotFraction('a', ['3', '4'])[1]);
  const [bn, setBn] = useState(shotFraction('b', ['5', '6'])[0]);
  const [bd, setBd] = useState(shotFraction('b', ['5', '6'])[1]);
  const [op, setOp] = useState<Op>(shotEnum('op', ['+', '-', '×', '÷'] as const, '+'));

  const out = useMemo(() => {
    const v = [parseWhole(an), parseWhole(ad), parseWhole(bn), parseWhole(bd)];
    if (v.some((x) => x === null)) return { error: 'badWhole' as const, r: null };
    const [a1, a2, b1, b2] = v as bigint[];
    if (a2 === 0n || b2 === 0n) return { error: 'zeroDen' as const, r: null };
    if (op === '÷' && b1 === 0n) return { error: 'divZero' as const, r: null };
    const r = fractionSteps({ num: a1, den: a2 }, op, { num: b1, den: b2 });
    return { error: null, r };
  }, [an, ad, bn, bd, op]);

  const bad = (s: string) => !parseWhole(s);
  const shown = out.r ? formatValue({ kind: 'rat', r: out.r.result }) : null;
  const mixed = out.r ? formatValue({ kind: 'rat', r: out.r.result }, undefined, { mixed: true }) : null;
  const res: Rat | null = out.r ? out.r.result : null;
  const hasSimplify = !!out.r && out.r.steps.some((s) => s.kind === 'simplify');
  // when nothing reduced, say so once, under the working (gcd 1: nothing to cancel)
  const lowest = out.r && !hasSimplify && out.r.result.d !== 1n ? out.r.steps.find((s): s is Extract<FracStep, { kind: 'combine' }> => s.kind === 'combine') : undefined;
  const share: ShareCard | null = shown ? {
    tool: 'school',
    title: t('school.title'),
    lines: [
      { value: `${an.trim()}/${ad.trim()} ${op === '-' ? '−' : op} ${bn.trim()}/${bd.trim()}` },
      { value: shown.plain, big: true },
    ],
    note: mixed && mixed.exact.type === 'mixed' ? `${t('school.mixed')}: ${mixed.plain}` : undefined,
  } : null;

  // "3/4 + 5/6" from the "?" sheet fills the two fractions and the operator
  const applyExample = (ex: ModuleExample) => {
    const b = parseBinaryExample(ex.text);
    const left = b && parseFractionText(b.a);
    const right = b && parseFractionText(b.b);
    if (!b || !left || !right) return;
    setAn(left[0]); setAd(left[1]); setBn(right[0]); setBd(right[1]); setOp(b.op);
  };

  return (
    <Screen title={t('school.title')} moduleId="school" onExample={applyExample}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <FracInput num={an} den={ad} onNum={setAn} onDen={setAd} topLabel={`${t('school.first')}: ${t('school.top')}`} bottomLabel={`${t('school.first')}: ${t('school.bottom')}`} invalid={bad(an) || bad(ad) || ad.trim() === '0'} />
        <Text variant="hero" style={DIG} accessibilityLabel={t('school.operator')}>{op === '-' ? '−' : op}</Text>
        <FracInput num={bn} den={bd} onNum={setBn} onDen={setBd} topLabel={`${t('school.second')}: ${t('school.top')}`} bottomLabel={`${t('school.second')}: ${t('school.bottom')}`} invalid={bad(bn) || bad(bd) || bd.trim() === '0'} />
      </View>
      <Row style={{ marginBottom: 12 }}>
        {OPS.map((o) => (
          <Pill key={o.op} label={o.label} accessibilityLabel={o.a11y} selected={op === o.op} onPress={() => setOp(o.op)} />
        ))}
      </Row>

      {out.error || !out.r ? (
        <Card style={{ padding: 16 }}><Text variant="body" tone="danger">{t(`school.${out.error ?? 'badWhole'}`)}</Text></Card>
      ) : (
        <>
          <Card fill={fill} style={{ padding: 16, marginBottom: 12 }}>
            <Text variant="small" tone="soft">{t('school.answer')}</Text>
            {shown ? (
              // the answer lands in a fixed box (tier 3), so the card does not jump as the result changes
              <ResultLand resultKey={shown.plain} minHeight={84} style={{ marginTop: 4, alignItems: 'flex-start' }}>
                <ExactView form={shown.exact} />
              </ResultLand>
            ) : null}
            {mixed && mixed.exact.type === 'mixed' ? (
              <View style={{ marginTop: 8 }}>
                <Text variant="micro" tone="soft">{t('school.mixed')}</Text>
                <ExactView form={mixed.exact} size={28} />
              </View>
            ) : null}
            {shown && res && !res.isInt() ? (
              <DecimalView decimal={shown.decimal} label={t('school.decimal')} style={{ marginTop: 8 }} />
            ) : null}
            {share ? <View style={{ alignItems: 'flex-end', marginTop: 4 }}><ShareLink card={share} hero={shown ? <ExactView form={shown.exact} size={36} /> : undefined} /></View> : null}
          </Card>
          <Card style={{ padding: 16, borderColor: th.border }}>
            <Text variant="h3" style={{ marginBottom: 10 }}>{t('school.steps')}</Text>
            {out.r.steps.map((s, i) => <StepRow key={i} i={i} step={s} />)}
            {lowest ? <Cancel from={lowest.result} gcd={1n} to={lowest.result} /> : null}
          </Card>
        </>
      )}
    </Screen>
  );
}

export default withTool('school', School);
