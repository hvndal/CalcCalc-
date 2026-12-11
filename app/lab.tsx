import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatValue, parseNumber } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { Rat } from '../src/engine/rat';
import {
  antiderivative, definiteIntegral, derivative, det, eDigits, formatPoly, inverse, parsePoly, piDigits, primeFactors,
  sqrtDigits, tangentLine, type Matrix,
} from '../src/engine/lab';
import { formatFactors, parseFactorable, parseMatrix, parseRadicand } from '../src/features/lab';
import { geometry } from '../src/design/tokens';
import { useSettings } from '../src/state/settings';
import { usePro } from '../src/state/pro';
import { i18n } from '../src/i18n';
import { shotEnum, shotNum, shotStr } from '../src/shot/params';
import { Card, Field, Key, Pill, Row, Screen, Text, useTheme, withTool } from '../src/ui';
import { ExactView } from '../src/ui/Fraction';

const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;
type Section = 'calculus' | 'primes' | 'digits' | 'matrix';
type CalcMode = 'derivative' | 'integral' | 'tangent' | 'definite';

const useSyntax = () => {
  const lang = useSettings((s) => s.language) ?? i18n.language;
  return useMemo(() => resolveNumberSyntax(lang), [lang]);
};

function Exact({ r, size }: { r: Rat; size?: number }) {
  const f = formatValue({ kind: 'rat', r });
  return <ExactView form={f.exact} size={size} />;
}

function Out({ children, error }: { children?: React.ReactNode; error?: string }) {
  const { fill } = useTheme();
  return (
    <Card fill={error ? undefined : fill} style={{ padding: 16, marginTop: 4 }}>
      {error ? <Text variant="body" tone="danger">{error}</Text> : children}
    </Card>
  );
}

function Calculus() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<CalcMode>(shotEnum('mode', ['derivative', 'integral', 'tangent', 'definite'] as const, 'derivative'));
  const [text, setText] = useState(shotStr('expr', '3x^2 - x/2 + 5'));
  const [x0, setX0] = useState(shotStr('x0', '2'));
  const [lo, setLo] = useState(shotStr('lo', '0'));
  const [hi, setHi] = useState(shotStr('hi', '3'));
  const syntax = useSyntax();
  const poly = useMemo(() => parsePoly(text), [text]);
  const rx = parseNumber(x0, syntax);
  const rlo = parseNumber(lo, syntax);
  const rhi = parseNumber(hi, syntax);

  let body: React.ReactNode;
  if (!poly) {
    body = <Out error={t('lab.badPoly')} />;
  } else if (mode === 'derivative') {
    body = <Out><Text variant="digitsSmall" style={DIG}>{formatPoly(derivative(poly))}</Text></Out>;
  } else if (mode === 'integral') {
    body = <Out><Text variant="digitsSmall" style={DIG}>{formatPoly(antiderivative(poly))} {t('lab.plusC')}</Text></Out>;
  } else if (mode === 'tangent') {
    if (!rx) body = <Out error={t('lab.badNumber')} />;
    else {
      const { slope, intercept } = tangentLine(poly, rx);
      body = (
        <Out>
          <Text variant="small" tone="soft">{t('lab.line')}</Text>
          <Text variant="digitsSmall" style={DIG}>y = {formatPoly({ coeffs: slope.sign() !== 0 ? [intercept, slope] : intercept.sign() !== 0 ? [intercept] : [] })}</Text>
          <Text variant="small" tone="soft" style={{ marginTop: 8 }}>{t('lab.slope')}</Text>
          <Exact r={slope} size={30} />
        </Out>
      );
    }
  } else if (!rlo || !rhi) {
    body = <Out error={t('lab.badNumber')} />;
  } else {
    body = (
      <Out>
        <Text variant="small" tone="soft">{t('lab.value')}</Text>
        <Exact r={definiteIntegral(poly, rlo, rhi)} />
      </Out>
    );
  }

  return (
    <>
      <Row style={{ marginBottom: 4 }}>
        {(['derivative', 'integral', 'tangent', 'definite'] as const).map((m) => (
          <Pill key={m} label={t(`lab.${m}`)} selected={mode === m} onPress={() => setMode(m)} />
        ))}
      </Row>
      <Field label={t('lab.poly')} value={text} onChangeText={setText} placeholder={t('lab.polyHint')} digits invalid={!poly && !!text.trim()} />
      {mode === 'tangent' ? <Field label={t('lab.at')} value={x0} onChangeText={setX0} keyboardType="numbers-and-punctuation" digits invalid={!rx} /> : null}
      {mode === 'definite' ? (
        <View style={{ flexDirection: 'row', columnGap: 12 }}>
          <Field flex={1} label={t('lab.from')} value={lo} onChangeText={setLo} keyboardType="numbers-and-punctuation" digits invalid={!rlo} />
          <Field flex={1} label={t('lab.to')} value={hi} onChangeText={setHi} keyboardType="numbers-and-punctuation" digits invalid={!rhi} />
        </View>
      ) : null}
      {body}
    </>
  );
}

function Primes() {
  const { t } = useTranslation();
  const [text, setText] = useState(shotStr('n', '360360'));
  const parsed = parseFactorable(text);
  const f = 'n' in parsed ? primeFactors(parsed.n) : null;
  const prime = f && f.length === 1 && f[0].e === 1;
  return (
    <>
      <Field label={t('lab.number')} value={text} onChangeText={setText} keyboardType="number-pad" digits invalid={!f && !!text.trim()} />
      {f ? (
        <Out>
          <Text variant="small" tone="soft">{prime ? t('lab.isPrime') : t('lab.factors')}</Text>
          <Text variant="digits" style={DIG}>{prime ? String(f[0].p) : formatFactors(f)}</Text>
        </Out>
      ) : (
        <Out error={t('lab.badNumber')} />
      )}
    </>
  );
}

function Digits() {
  const { t } = useTranslation();
  const [what, setWhat] = useState<'pi' | 'e' | 'sqrt'>(shotEnum('what', ['pi', 'e', 'sqrt'] as const, 'pi'));
  const [count, setCount] = useState(shotNum('count', 50));
  const [rad, setRad] = useState(shotStr('rad', '2'));
  const syntax = useSyntax();
  const r = parseRadicand(rad, syntax);
  const digits = what === 'pi' ? piDigits(count) : what === 'e' ? eDigits(count) : r ? sqrtDigits(r, count) : null;
  return (
    <>
      <Row>
        {(['pi', 'e', 'sqrt'] as const).map((k) => (
          <Pill key={k} label={t(`lab.${k}`)} accessibilityLabel={k === 'sqrt' ? t('lab.sqrtOf') : t(`lab.${k}`)} selected={what === k} onPress={() => setWhat(k)} />
        ))}
      </Row>
      {what === 'sqrt' ? <Field label={t('lab.sqrtOf')} value={rad} onChangeText={setRad} keyboardType="decimal-pad" digits invalid={!r} /> : null}
      <Text variant="small" tone="soft">{t('lab.count')}</Text>
      <Row style={{ marginBottom: 8 }}>
        {[10, 50, 100, 500].map((n) => (
          <Pill key={n} label={t('lab.digitsCount', { count: n })} selected={count === n} onPress={() => setCount(n)} />
        ))}
      </Row>
      {digits ? (
        <Out>
          <Text variant="body" style={[DIG, { lineHeight: 26, letterSpacing: 0.5 }]} selectable>{digits}</Text>
        </Out>
      ) : (
        <Out error={t('lab.badRadicand')} />
      )}
    </>
  );
}

const SEED: Record<number, string[][]> = {
  2: [['2', '1'], ['5', '3']],
  3: [['2', '0', '1'], ['1', '3', '2'], ['1', '1', '2']],
};

function MatrixTool() {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const syntax = useSyntax();
  const [n, setN] = useState<2 | 3>(shotNum('n', 2) === 3 ? 3 : 2);
  const [cells, setCells] = useState<Record<number, string[][]>>(SEED);
  const grid = cells[n];
  const setCell = (r: number, c: number, v: string) =>
    setCells((all) => ({ ...all, [n]: all[n].map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) }));
  const m: Matrix | null = parseMatrix(grid, syntax);
  const d = m ? det(m) : null;
  const inv = m && d && d.sign() !== 0 ? inverse(m) : null;
  const cellWidth = n === 2 ? 72 : 60;

  const cell = (r: Rat) => {
    const f = formatValue({ kind: 'rat', r });
    return <View style={{ width: cellWidth, minHeight: 56, alignItems: 'center', justifyContent: 'center' }}><ExactView form={f.exact} size={20} /></View>;
  };

  return (
    <>
      <Text variant="small" tone="soft">{t('lab.size')}</Text>
      <Row style={{ marginBottom: 8 }}>
        <Pill label="2×2" selected={n === 2} onPress={() => setN(2)} />
        <Pill label="3×3" selected={n === 3} onPress={() => setN(3)} />
      </Row>
      <View style={{ alignSelf: 'flex-start', marginBottom: 12 }}>
        {grid.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row' }}>
            {row.map((v, c) => (
              <TextInput
                key={c}
                value={v}
                onChangeText={(s) => setCell(r, c, s)}
                keyboardType="numbers-and-punctuation"
                autoCorrect={false}
                accessibilityLabel={t('lab.cell', { r: r + 1, c: c + 1 })}
                style={{
                  width: cellWidth, minHeight: geometry.hit, margin: 3, textAlign: 'center',
                  borderWidth: geometry.border, borderColor: th.border, backgroundColor: th.surface, color: th.ink,
                  fontFamily: 'CourierPrime_700Bold', fontSize: 18,
                }}
              />
            ))}
          </View>
        ))}
      </View>
      {m && d ? (
        <Out>
          <Text variant="small" tone="soft">{t('lab.det')}</Text>
          <Exact r={d} size={32} />
          <Text variant="small" tone="soft" style={{ marginTop: 12, marginBottom: 4 }}>{t('lab.inverse')}</Text>
          {inv ? (
            <View style={{ alignSelf: 'flex-start' }}>
              {inv.map((row, r) => <View key={r} style={{ flexDirection: 'row' }}>{row.map((x, c) => <React.Fragment key={c}>{cell(x)}</React.Fragment>)}</View>)}
            </View>
          ) : (
            <Text variant="body" tone="soft">{t('lab.singular')}</Text>
          )}
        </Out>
      ) : (
        <Out error={t('lab.badMatrix')} />
      )}
    </>
  );
}

function Locked() {
  const { t } = useTranslation();
  const { fill } = useTheme();
  return (
    <Card fill={fill} style={{ padding: 20 }}>
      <Text variant="h2">{t('lab.locked')}</Text>
      <Text variant="body" tone="soft" style={{ marginVertical: 12 }}>{t('lab.lockedBody')}</Text>
      <View style={{ height: 56, flexDirection: 'row' }}>
        <Key kind="primary" label={t('lab.unlock')} onPress={() => router.push('/paywall')} />
      </View>
    </Card>
  );
}

function Lab() {
  const { t } = useTranslation();
  const isPro = usePro((s) => s.isPro);
  const [section, setSection] = useState<Section>(shotEnum('section', ['calculus', 'primes', 'digits', 'matrix'] as const, 'calculus'));
  return (
    <Screen title={t('lab.title')} moduleId="lab">
      {!isPro ? (
        <Locked />
      ) : (
        <>
          <Row style={{ marginBottom: 8 }}>
            {(['calculus', 'primes', 'digits', 'matrix'] as const).map((s) => (
              <Pill key={s} label={t(`lab.${s}`)} selected={section === s} onPress={() => setSection(s)} />
            ))}
          </Row>
          {section === 'calculus' ? <Calculus /> : section === 'primes' ? <Primes /> : section === 'digits' ? <Digits /> : <MatrixTool />}
        </>
      )}
    </Screen>
  );
}

export default withTool('lab', Lab);
