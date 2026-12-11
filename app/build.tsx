import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatRatDecimal } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { Rat } from '../src/engine/rat';
import { PRECISIONS, combineLengths, type Precision } from '../src/features/build';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { shotEnum, shotNum, shotStr } from '../src/shot/params';
import { parseBinaryExample, type ModuleExample } from '../src/modules/examples';
import { Card, Field, Pill, Row, Rule, Screen, Text, useTheme, withTool } from '../src/ui';
import { FracStack } from '../src/ui/Fraction';

const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;

function Build() {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  const [a, setA] = useState(shotStr('a', "5' 3 3/8\""));
  const [b, setB] = useState(shotStr('b', "2' 4 1/2\""));
  const [op, setOp] = useState<'+' | '-'>(shotEnum('op', ['+', '-'] as const, '+'));
  const [den, setDen] = useState<Precision>(shotNum('round', 16) as Precision);

  const res = useMemo(() => combineLengths(a, b, op, den, syntax), [a, b, op, den, syntax]);
  const dec = (r: Rat, places: number) => formatRatDecimal(r, places, syntax);

  // "5' 3 3/8\" + 2' 4 1/2\"" from the "?" sheet fills both lengths and the operator
  const applyExample = (ex: ModuleExample) => {
    const b = parseBinaryExample(ex.text);
    if (!b || (b.op !== '+' && b.op !== '-')) return;
    setA(b.a); setB(b.b); setOp(b.op);
  };

  return (
    <Screen title={t('build.title')} moduleId="build" onExample={applyExample}>
      <Text variant="small" tone="soft" style={{ marginBottom: 12 }}>{t('build.enter')}</Text>
      <Field label={t('build.first')} value={a} onChangeText={setA} placeholder={t('build.placeholderA')} digits invalid={res.status === 'error' && res.which === 'a'} />
      <Row style={{ marginBottom: 8 }}>
        <Pill label={t('build.add')} selected={op === '+'} onPress={() => setOp('+')} />
        <Pill label={t('build.subtract')} selected={op === '-'} onPress={() => setOp('-')} />
      </Row>
      <Field label={t('build.second')} value={b} onChangeText={setB} placeholder={t('build.placeholderB')} digits invalid={res.status === 'error' && res.which === 'b'} />

      <Text variant="small" tone="soft">{t('build.precision')}</Text>
      <Row style={{ marginBottom: 12 }}>
        {PRECISIONS.map((p) => (
          <Pill key={p} label={`1/${p}`} accessibilityLabel={t('build.nearest', { den: p })} selected={den === p} onPress={() => setDen(p)} />
        ))}
      </Row>

      {res.status === 'empty' ? (
        <Card fill={fill} style={{ padding: 16 }}><Text variant="body" tone="soft">{t('build.empty')}</Text></Card>
      ) : res.status === 'error' ? (
        <Card style={{ padding: 16 }}><Text variant="body" tone="danger">{t('build.error')}</Text></Card>
      ) : (
        <Card fill={fill} style={{ padding: 16 }}>
          <Text variant="small" tone="soft">{t('build.result')}</Text>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}
            accessible
            accessibilityLabel={`${res.fi.negative ? '−' : ''}${res.fi.feet} ${t('build.ft')} ${res.fi.inches} ${res.fi.num > 0n ? `${res.fi.num}/${res.fi.den}` : ''} ${t('build.in')}`}
          >
            {res.fi.negative ? <Text variant="digits" style={DIG}>−</Text> : null}
            {res.fi.feet > 0n ? (
              <>
                <Text variant="digits" style={DIG}>{String(res.fi.feet)}</Text>
                <Text variant="h3" style={{ marginHorizontal: 6 }}>{t('build.ft')}</Text>
              </>
            ) : null}
            {res.fi.inches > 0n || (res.fi.num === 0n && res.fi.feet === 0n) ? <Text variant="digits" style={DIG}>{String(res.fi.inches)}</Text> : null}
            {res.fi.num > 0n ? <FracStack num={String(res.fi.num)} den={String(res.fi.den)} size={30} /> : null}
            {res.fi.inches > 0n || res.fi.num > 0n || res.fi.feet === 0n ? <Text variant="h3" style={{ marginStart: 6 }}>{t('build.in')}</Text> : null}
          </View>
          <Text variant="small" tone={res.fi.exact ? 'accent' : 'soft'} style={{ marginTop: 8 }}>
            {res.fi.exact ? t('build.exact') : `${t('build.nearest', { den })} · ${t('build.off', { err: dec(res.fi.error.abs(), 4) })}`}
          </Text>
          <Rule />
          <Row>
            <View style={{ marginEnd: 24, marginBottom: 4 }}>
              <Text variant="micro" tone="soft">{t('build.decimal')}</Text>
              <Text variant="bodyBold" style={DIG}>{dec(res.total, 4)} {t('build.in')}</Text>
            </View>
            <View style={{ marginBottom: 4 }}>
              <Text variant="micro" tone="soft">{t('build.metric')}</Text>
              <Text variant="bodyBold" style={DIG}>{dec(res.mm, 1)} {t('build.mm')}</Text>
              <Text variant="bodyBold" style={DIG}>{dec(res.mm.div(Rat.of(10)), 2)} {t('build.cm')}</Text>
            </View>
          </Row>
        </Card>
      )}
    </Screen>
  );
}

export default withTool('build', Build);
