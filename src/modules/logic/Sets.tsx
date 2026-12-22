import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  evalSets, formatSet, formatSetExpr, identityLaw, inclusionExclusion, parseSetExpr, parseSetLiteral, powerSetSize, prettifySetExpr,
  sameRegions, setsOf, vennRegions,
} from '../../engine/sets';
import Svg, { ClipPath, Circle, Defs, G, Mask, Rect } from 'react-native-svg';
import { palette } from '../../design/tokens';
import { Field, Pill, Row, Text, useTheme } from '../../ui';
import { Lines } from '../lab/kit';

const MONO = { fontFamily: 'CourierPrime_400Regular' } as const;
const OPS = ['∪', '∩', '−', 'Δ', "'", '(', ')', 'U', '∅'] as const;

function Row2({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ marginBottom: 6 }}>
      <Text variant="small" tone="soft">{label}</Text>
      <Text variant="body" style={MONO} selectable>{value}</Text>
    </View>
  );
}

/**
 * Two or three overlapping circles with the chosen regions filled solid. Each region is the circles it is inside (nested
 * clips = their intersection) minus the circles it is outside (a mask). Masks have the first set as the high bit.
 */
function Venn({ sets, inside }: { sets: readonly string[]; inside: ReadonlySet<number> }) {
  const { t: th } = useTheme();
  const three = sets.length === 3;
  const W = 190, H = three ? 170 : 120, R = three ? 52 : 48;
  const centres = three ? [[70, 60], [120, 60], [95, 105]] : [[72, 60], [118, 60]];
  const n = centres.length;
  const labelAt = three ? [[50, 48], [140, 48], [95, 128]] : [[50, 60], [140, 60]];
  const fill = palette.blueFill;
  const masks = Array.from({ length: 1 << n }, (_, m) => m).filter((m) => inside.has(m));
  return (
    <View style={{ width: W, height: H, marginVertical: 8, direction: 'ltr' }} accessible accessibilityLabel={sets.join(', ')}>
      <Svg width={W} height={H}>
        <Defs>
          {centres.map(([cx, cy], i) => <ClipPath key={`c${i}`} id={`vc${i}`}><Circle cx={cx} cy={cy} r={R} /></ClipPath>)}
          {masks.map((m) => (
            <Mask key={`m${m}`} id={`vm${m}`} x="0" y="0" width={W} height={H}>
              <Rect width={W} height={H} fill="#fff" />
              {centres.map(([cx, cy], i) => ((m >> (n - 1 - i)) & 1 ? null : <Circle key={i} cx={cx} cy={cy} r={R} fill="#000" />))}
            </Mask>
          ))}
        </Defs>
        <Rect width={W} height={H} fill={th.surface} stroke={th.border} strokeWidth={1} />
        {masks.map((m) => {
          const included = centres.map((_, i) => i).filter((i) => (m >> (n - 1 - i)) & 1);
          // nest the clips: each <G> clips to one circle, so the innermost shape is clipped to all of them
          const rect = <Rect width={W} height={H} fill={fill} />;
          const clipped = included.reduceRight<React.ReactNode>((inner, i) => <G clipPath={`url(#vc${i})`}>{inner}</G>, rect);
          return <G key={m} mask={`url(#vm${m})`}>{clipped}</G>;
        })}
        {centres.map(([cx, cy], i) => <Circle key={i} cx={cx} cy={cy} r={R} fill="none" stroke={th.ink} strokeWidth={2} />)}
      </Svg>
      {labelAt.map(([x, y], i) => <Text key={i} variant="bodyBold" style={{ position: 'absolute', left: x - 8, top: y - 10 }}>{sets[i]}</Text>)}
    </View>
  );
}

/** A region as set algebra, the same in every language: mask bit set means inside that set. */
function regionText(mask: number, sets: readonly string[]): string {
  const parts = sets.map((n, i) => ((mask >> (sets.length - 1 - i)) & 1 ? n : `${n}′`));
  return mask === 0 ? `(${sets.join('∪')})′` : parts.join('∩');
}

export function SetsTab({ locked }: { locked?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState('(A ∪ B)′');
  const [other, setOther] = useState("A' ∩ B'");
  const [aText, setA] = useState('{1, 2, 3, 4}');
  const [bText, setB] = useState('{3, 4, 5}');
  const [uText, setU] = useState('{1, 2, 3, 4, 5, 6}');
  const expr = parseSetExpr(text);
  const exprOther = parseSetExpr(other);
  const names = expr ? setsOf(expr) : [];
  const venn = expr ? vennRegions(expr, names.length ? names : undefined) : null;
  const same = expr && exprOther ? sameRegions(expr, exprOther) : null;
  const law = expr && exprOther ? identityLaw(expr, exprOther) : null;
  const A = parseSetLiteral(aText), B = parseSetLiteral(bText), U = parseSetLiteral(uText);
  const concrete = expr && A && B && U ? evalSets(expr, { A, B }, U) : null;
  const ie = A && B ? inclusionExclusion({ a: A.size, b: B.size, ab: [...A].filter((x) => B.has(x)).length, total: U?.size }) : null;
  return (
    <>
      <Field label={t('logic.set.expr')} value={text} onChangeText={(x) => setText(prettifySetExpr(x))} digits editable={!locked} invalid={!expr && !!text.trim()} />
      {locked ? null : <Row style={{ marginBottom: 8, direction: 'ltr' }}>{OPS.map((o) => <Pill key={o} label={o} onPress={() => setText((c) => `${c}${o === '∪' || o === '∩' || o === '−' || o === 'Δ' ? ` ${o} ` : o}`)} />)}</Row>}
      {expr ? <Row2 label={t('logic.set.read')} value={formatSetExpr(expr)} /> : <Text variant="small" tone="soft">{t('logic.unfinished')}</Text>}
      {venn ? <Venn sets={venn.sets} inside={new Set(venn.insideMasks)} /> : null}
      {venn ? <Row2 label={t('logic.set.regions')} value={venn.regions.filter((r) => r.inside).map((r) => regionText(r.mask, venn.sets)).join(' · ') || '∅'} /> : null}
      {locked ? null : (
        <>
          <View style={{ flexDirection: 'row', columnGap: 12 }}>
            <Field flex={1} label="A" value={aText} onChangeText={setA} digits invalid={!A} />
            <Field flex={1} label="B" value={bText} onChangeText={setB} digits invalid={!B} />
          </View>
          <Field label="U" value={uText} onChangeText={setU} digits invalid={!U} />
          {concrete ? <Row2 label={t('logic.set.result')} value={formatSet(concrete)} /> : null}
          {A ? <Row2 label={t('logic.set.powerSet')} value={`2^${A.size} = ${powerSetSize(A.size)}`} /> : null}
          {ie ? <Lines title={t('logic.set.counting')} lines={ie.steps} /> : null}
          <View style={{ marginTop: 12 }}>
            <Field label={t('logic.set.compare')} value={other} onChangeText={(x) => setOther(prettifySetExpr(x))} digits invalid={!exprOther && !!other.trim()} />
            {same ? (
              <Text variant="body" style={MONO}>
                {same.same ? `${t('logic.s.equivalent')}${law ? ` · ${law}` : ''}` : t('logic.set.differ', { where: same.witness ? regionText(same.witness.mask, same.sets) : '' })}
              </Text>
            ) : null}
          </View>
        </>
      )}
    </>
  );
}
