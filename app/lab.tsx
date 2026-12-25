import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatValue, parseNumber } from '../src/engine/format';
import { Rat } from '../src/engine/rat';
import {
  antiderivative, definiteIntegral, derivative, det, eDigits, formatPoly, inverse, parsePoly, piDigits, primeFactors,
  matMul, sqrtDigits, tangentLine, type Matrix,
} from '../src/engine/lab';
import { formatFactors, parseFactorable, parseMatrix, parseRadicand } from '../src/features/lab';
import { geometry } from '../src/design/tokens';
import { usePro } from '../src/state/pro';
import { shotEnum, shotNum, shotStr } from '../src/shot/params';
import { Card, Enter, Field, Key, Pill, Row, Screen, Text, useTheme, withTool } from '../src/ui';
import { CountingTool } from '../src/modules/lab/Counting';
import { FunctionsTool } from '../src/modules/lab/Functions';
import { LabIndex } from '../src/modules/lab/Index';
import { NumbersTool } from '../src/modules/lab/Numbers';
import { EXAMPLE_PRIME, EXAMPLE_SECTIONS, isSection, type Section } from '../src/modules/lab/sections';
import type { ModuleExample } from '../src/modules/examples';
import { PowersTool } from '../src/modules/lab/Powers';
import { PenGraph, type PenCurve } from '../src/ui/PenGraph';
import { Ripple, useSettled } from '../src/ui/Receipt';
import { Sieve } from '../src/ui/Sieve';
import { sieveLimit } from '../src/ui/sieveMath';
import { antiCoeffs, derivCoeffs, tangentCoeffs } from '../src/ui/penPath';
import type { ShareCard } from '../src/features/share';
import { DIG, Exact, Out, card, plain, useSyntax } from '../src/modules/lab/kit';
import { ExactView } from '../src/ui/Fraction';

type CalcMode = 'derivative' | 'integral' | 'tangent' | 'definite';

const CALC_MODES = ['derivative', 'integral', 'tangent', 'definite'] as const;

function Calculus({ free, initial }: { free?: boolean; initial?: string }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<CalcMode>(() => (free ? 'derivative' : CALC_MODES.find((m) => m === initial) ?? shotEnum('mode', CALC_MODES, 'derivative')));
  const [text, setText] = useState(shotStr('expr', '3x^2 - x/2 + 5'));
  const [x0, setX0] = useState(shotStr('x0', '2'));
  const [lo, setLo] = useState(shotStr('lo', '0'));
  const [hi, setHi] = useState(shotStr('hi', '3'));
  const syntax = useSyntax();
  const poly = useMemo(() => parsePoly(text), [text]);
  const rx = parseNumber(x0, syntax);
  const rlo = parseNumber(lo, syntax);
  const rhi = parseNumber(hi, syntax);
  const editable = !free;

  let body: React.ReactNode;
  let answer: ShareCard | null = null;
  // the pen graph: the polynomial in ink, and its second curve (derivative, integral, tangent) in the accent
  let curves: PenCurve[] | null = null;
  let area: { lo: number; hi: number } | undefined;
  let point: number | undefined;
  let anchors: number[] = [];
  const coeffs = poly ? poly.coeffs.map((c) => c.toNumber()) : null;
  const typed = { label: t('lab.poly'), value: text.trim() };
  const key = `${mode}|${text}|${x0}|${lo}|${hi}`;

  if (!poly || !coeffs) {
    body = <Out error={t('lab.badPoly')} />;
  } else if (mode === 'derivative') {
    const f = formatPoly(derivative(poly));
    curves = [{ coeffs, tone: 'ink' }, { coeffs: derivCoeffs(coeffs), tone: 'accent', delayMs: 300 }];
    answer = card(t('lab.derivative'), typed, { label: t('lab.derivative'), value: f });
    body = <Out landKey={key} share={answer}><Text variant="small" tone="soft">{t('lab.derivative')}</Text><Text variant="digitsSmall" style={DIG}>{f}</Text></Out>;
  } else if (mode === 'integral') {
    const f = `${formatPoly(antiderivative(poly))} ${t('lab.plusC')}`;
    curves = [{ coeffs, tone: 'ink' }, { coeffs: antiCoeffs(coeffs), tone: 'accent', delayMs: 300 }];
    answer = card(t('lab.integral'), typed, { label: t('lab.integral'), value: f });
    body = <Out landKey={key} share={answer}><Text variant="small" tone="soft">{t('lab.integral')}</Text><Text variant="digitsSmall" style={DIG}>{f}</Text></Out>;
  } else if (mode === 'tangent') {
    if (!rx) body = <Out error={t('lab.badNumber')} />;
    else {
      const { slope, intercept } = tangentLine(poly, rx);
      const line = `y = ${formatPoly({ coeffs: slope.sign() !== 0 ? [intercept, slope] : intercept.sign() !== 0 ? [intercept] : [] })}`;
      const x = rx.toNumber();
      curves = [{ coeffs, tone: 'ink' }, { coeffs: tangentCoeffs(coeffs, x), tone: 'accent', delayMs: 300 }];
      point = x;
      anchors = [x];
      answer = card(t('lab.tangent'), typed, { label: t('lab.line'), value: line }, [{ label: t('lab.at'), value: x0.trim() }, { label: t('lab.slope'), value: plain(slope) }]);
      body = (
        <Out landKey={key} share={answer}>
          <Text variant="small" tone="soft">{t('lab.line')}</Text>
          <Text variant="digitsSmall" style={DIG}>{line}</Text>
          <Text variant="small" tone="soft" style={{ marginTop: 8 }}>{t('lab.slope')}</Text>
          <Exact r={slope} size={30} />
        </Out>
      );
    }
  } else if (!rlo || !rhi) {
    body = <Out error={t('lab.badNumber')} />;
  } else {
    const value = definiteIntegral(poly, rlo, rhi);
    curves = [{ coeffs, tone: 'ink' }];
    area = { lo: rlo.toNumber(), hi: rhi.toNumber() };
    anchors = [area.lo, area.hi];
    answer = card(t('lab.definite'), typed, { label: t('lab.value'), value: plain(value) }, [{ label: `${t('lab.from')} → ${t('lab.to')}`, value: `${lo.trim()} → ${hi.trim()}` }]);
    body = (
      <Out landKey={key} share={answer}>
        <Text variant="small" tone="soft">{t('lab.value')}</Text>
        <Exact r={value} />
      </Out>
    );
  }
  // the graph is drawn again once the typing pauses
  const drawKey = useSettled(key, 450);

  return (
    <>
      {free ? null : (
        <Row style={{ marginBottom: 4 }}>
          {(['derivative', 'integral', 'tangent', 'definite'] as const).map((m) => (
            <Pill key={m} label={t(`lab.${m}`)} selected={mode === m} onPress={() => setMode(m)} />
          ))}
        </Row>
      )}
      <Field label={t('lab.poly')} value={text} onChangeText={setText} placeholder={t('lab.polyHint')} digits editable={editable} invalid={!poly && !!text.trim()} />
      {mode === 'tangent' ? <Field label={t('lab.at')} value={x0} onChangeText={setX0} keyboardType="numbers-and-punctuation" digits editable={editable} invalid={!rx} /> : null}
      {mode === 'definite' ? (
        <View style={{ flexDirection: 'row', columnGap: 12 }}>
          <Field flex={1} label={t('lab.from')} value={lo} onChangeText={setLo} keyboardType="numbers-and-punctuation" digits editable={editable} invalid={!rlo} />
          <Field flex={1} label={t('lab.to')} value={hi} onChangeText={setHi} keyboardType="numbers-and-punctuation" digits editable={editable} invalid={!rhi} />
        </View>
      ) : null}
      {curves ? (
        <View style={{ marginBottom: 12 }}>
          <PenGraph curves={curves} area={area} point={point} anchors={anchors} drawKey={drawKey} accessibilityLabel={t('lab.graph', { what: t(`lab.${mode}`) })} />
        </View>
      ) : null}
      {body}
    </>
  );
}

function Primes({ free, seed }: { free?: boolean; seed?: string }) {
  const { t } = useTranslation();
  const [text, setText] = useState(free ? EXAMPLE_PRIME : seed ?? shotStr('n', '360360'));
  const parsed = parseFactorable(text);
  const n = 'n' in parsed ? parsed.n : null;
  const f = n !== null ? primeFactors(n) : null;
  const prime = f && f.length === 1 && f[0].e === 1;
  const answer = f
    ? card(t('lab.primes'), { label: t('lab.number'), value: text.trim() }, { label: prime ? t('lab.isPrime') : t('lab.factors'), value: prime ? String(f[0].p) : formatFactors(f) })
    : null;
  return (
    <>
      <Field label={t('lab.number')} value={text} onChangeText={setText} keyboardType="number-pad" digits editable={!free} invalid={!f && !!text.trim()} />
      {f ? (
        <Out landKey={text.trim()} share={answer}>
          <Text variant="small" tone="soft">{prime ? t('lab.isPrime') : t('lab.factors')}</Text>
          <Text variant="digits" style={DIG}>{prime ? String(f[0].p) : formatFactors(f)}</Text>
        </Out>
      ) : (
        <Out error={t('lab.badNumber')} />
      )}
      {/* the sieve: the grid is capped at 100 numbers; the typed number is ringed when it is inside */}
      <View style={{ marginTop: 12 }}>
        <Sieve limit={sieveLimit(n)} highlight={n !== null && n <= 100n ? Number(n) : null} />
      </View>
    </>
  );
}

function Digits({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const [what, setWhat] = useState<'pi' | 'e' | 'sqrt'>(free ? 'pi' : shotEnum('what', ['pi', 'e', 'sqrt'] as const, 'pi'));
  const [count, setCount] = useState(free ? 50 : shotNum('count', 50));
  const [rad, setRad] = useState(shotStr('rad', '2'));
  const syntax = useSyntax();
  const r = parseRadicand(rad, syntax);
  const digits = what === 'pi' ? piDigits(count) : what === 'e' ? eDigits(count) : r ? sqrtDigits(r, count) : null;
  // a long run of digits does not fit a picture: the share carries the start of it, marked with an ellipsis
  const shown = digits ? (digits.length > 60 ? `${digits.slice(0, 60)}…` : digits) : '';
  const answer = digits
    ? card(t('lab.digits'), { label: t('lab.count'), value: t('lab.digitsCount', { count }) }, { label: what === 'sqrt' ? t('lab.sqrtOf') : t(`lab.${what}`), value: shown })
    : null;
  return (
    <>
      {free ? null : (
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
        </>
      )}
      {digits ? (
        <Out landKey={`${what}|${count}|${rad}`} share={answer}>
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

function MatrixTool({ free }: { free?: boolean }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const syntax = useSyntax();
  const [n, setN] = useState<2 | 3>(free ? 2 : shotNum('n', 2) === 3 ? 3 : 2);
  const [cells, setCells] = useState<Record<number, string[][]>>(SEED);
  const grid = cells[n];
  const setCell = (r: number, c: number, v: string) =>
    setCells((all) => ({ ...all, [n]: all[n].map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) }));
  const m: Matrix | null = parseMatrix(grid, syntax);
  const d = m ? det(m) : null;
  const inv = m && d && d.sign() !== 0 ? inverse(m) : null;
  // the matrix times its inverse: the identity, shown as a check, so the inverse is seen to work
  const product = m && inv ? matMul(m, inv) : null;
  const cellWidth = n === 2 ? 72 : 60;
  // the cells ripple in from the top-left corner once the typing pauses
  const sig = grid.map((row) => row.join(',')).join(';');
  const rippled = useSettled(sig, 450);
  const [tick, setTick] = useState(0); // a touch on the cells finishes the ripple

  const cell = (r: Rat, row: number, col: number) => {
    const f = formatValue({ kind: 'rat', r });
    return (
      <Ripple rippleKey={rippled} skipTick={tick} index={row + col} style={{ width: cellWidth, minHeight: 56, alignItems: 'center', justifyContent: 'center' }}>
        <ExactView form={f.exact} size={20} />
      </Ripple>
    );
  };
  const rowsOf = (a: Matrix) => a.map((row) => row.map(plain).join('  ')).join(' ; ');
  const answer = m && d
    ? card(t('lab.matrix'), { label: t('lab.size'), value: `${n}×${n}` }, { label: t('lab.det'), value: plain(d) }, inv ? [{ label: t('lab.inverse'), value: rowsOf(inv) }] : [])
    : null;

  return (
    <>
      {free ? null : (
        <>
          <Text variant="small" tone="soft">{t('lab.size')}</Text>
          <Row style={{ marginBottom: 8 }}>
            <Pill label="2×2" selected={n === 2} onPress={() => setN(2)} />
            <Pill label="3×3" selected={n === 3} onPress={() => setN(3)} />
          </Row>
        </>
      )}
      <View style={{ alignSelf: 'flex-start', marginBottom: 12 }}>
        {grid.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row' }}>
            {row.map((v, c) => (
              <TextInput
                key={c}
                value={v}
                onChangeText={(s) => setCell(r, c, s)}
                editable={!free}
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
        <Out landKey={sig} share={answer}>
         <View onTouchStart={() => setTick((n) => n + 1)}>
          <Text variant="small" tone="soft">{t('lab.det')}</Text>
          <Exact r={d} size={32} />
          <Text variant="small" tone="soft" style={{ marginTop: 12, marginBottom: 4 }}>{t('lab.inverse')}</Text>
          {inv ? (
            <View style={{ alignSelf: 'flex-start' }}>
              {inv.map((row, r) => <View key={r} style={{ flexDirection: 'row' }}>{row.map((x, c) => <React.Fragment key={c}>{cell(x, r, c)}</React.Fragment>)}</View>)}
            </View>
          ) : (
            <Text variant="body" tone="soft">{t('lab.singular')}</Text>
          )}
          {product ? (
            <>
              <Text variant="small" tone="soft" style={{ marginTop: 12, marginBottom: 4 }}>{t('lab.check')}</Text>
              <View style={{ alignSelf: 'flex-start' }}>
                {product.map((row, r) => <View key={r} style={{ flexDirection: 'row' }}>{row.map((x, c) => <React.Fragment key={c}>{cell(x, r, c)}</React.Fragment>)}</View>)}
              </View>
            </>
          ) : null}
         </View>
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
    <Card fill={fill} style={{ padding: 20, marginTop: 8 }}>
      <Text variant="h2">{t('lab.locked')}</Text>
      <Text variant="body" tone="soft" style={{ marginVertical: 12 }}>{t('lab.lockedBody')}</Text>
      <View style={{ height: 56, flexDirection: 'row' }}>
        <Key kind="primary" feelKind="open" label={t('lab.unlock')} onPress={() => router.push('/paywall')} />
      </View>
    </Card>
  );
}

/** A section opened by a link has nothing behind it: back then goes to the index. */
const toIndex = () => (router.canGoBack() ? router.back() : router.replace('/lab'));

function Lab() {
  const { t } = useTranslation();
  const isPro = usePro((s) => s.isPro);
  // /lab is the index; /lab?section=primes is one workbench (a task adds `mode` and `order`). `eg` and `n` say an example was just tapped.
  const params = useLocalSearchParams<{ section?: string; mode?: string; order?: string; eg?: string; n?: string }>();
  const section: Section | null = isSection(params.section) ? params.section : null;
  // Without Pro each section still shows one worked example (fixed, not editable) before the offer to unlock.
  const free = !isPro;
  // an example from the "?" sheet, or the task chosen on Home, opens its own section
  const openExample = (e: ModuleExample) => router.setParams({ section: EXAMPLE_SECTIONS[e.index], eg: String(e.index), n: String(Date.now()), mode: undefined, order: undefined });
  return (
    // keyed so that a section starts at its top, not where the index was scrolled to
    <Screen key={section ?? 'index'} title={section ? t(`lab.${section}`) : t('lab.title')} moduleId="lab" onExample={openExample} onBack={section ? toIndex : undefined}>
      {section === null ? (
        <LabIndex free={free} onOpen={(s) => router.push({ pathname: '/lab', params: { section: s } })} />
      ) : (
        <>
          {free ? <Text variant="micro" tone="soft" style={{ marginBottom: 6 }}>{t('lab.freeExample')}</Text> : null}
          {/* each section steps in when it is opened, and again when an example is filled in */}
          <Enter key={`${section}${free}${params.mode ?? ''}${params.order ?? ''}${params.n ?? ''}`}>
            {section === 'calculus' ? <Calculus free={free} initial={params.eg === '0' ? 'derivative' : params.mode} /> : section === 'functions' ? <FunctionsTool free={free} initialMode={params.mode} initialOrder={params.order} /> : section === 'primes' ? <Primes free={free} seed={params.eg === '1' ? EXAMPLE_PRIME : undefined} /> : section === 'digits' ? <Digits free={free} /> : section === 'matrix' ? <MatrixTool free={free} /> : section === 'numbers' ? <NumbersTool free={free} /> : section === 'powers' ? <PowersTool free={free} /> : <CountingTool free={free} />}
          </Enter>
          {free ? <Locked /> : null}
        </>
      )}
    </Screen>
  );
}

export default withTool('lab', Lab);
