import React, { useMemo, useRef, useState } from 'react';
import { InputAccessoryView, Platform, View, type KeyboardTypeOptions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatRatDecimal } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { Rat } from '../src/engine/rat';
import { PRECISIONS, combineLengths, type Precision } from '../src/features/build';
import { insertAt, readSegments, readoutText, retarget } from '../src/features/ruler';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { shotEnum, shotNum, shotStr } from '../src/shot/params';
import { parseBinaryExample, type ModuleExample } from '../src/modules/examples';
import { Card, Field, type FieldInput, Key, Pill, ResultLand, Row, Rule, Screen, ShareLink, Text, useTheme, withTool } from '../src/ui';
import { FracStack } from '../src/ui/Fraction';
import { Ruler } from '../src/ui/Ruler';
import { useBox } from '../src/ui/useLatest';

const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;
// iOS only: the number pad with punctuation. Other systems open their normal keyboard.
const LENGTH_KEYBOARD: KeyboardTypeOptions = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'default';
const MARKS_ID = 'buildMarks';
type FieldId = 'a' | 'b';
type Sel = { start: number; end: number };

function Build() {
  const { t } = useTranslation();
  const { fill, t: th } = useTheme();
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  const [a, setA] = useState(shotStr('a', "5' 3 3/8\""));
  const [b, setB] = useState(shotStr('b', "2' 4 1/2\""));
  const [op, setOp] = useState<'+' | '-'>(shotEnum('op', ['+', '-'] as const, '+'));
  const [den, setDen] = useState<Precision>(shotNum('round', 16) as Precision);

  const res = useMemo(() => combineLengths(a, b, op, den, syntax), [a, b, op, den, syntax]);
  const seg = useMemo(() => readSegments(a, b, op, syntax), [a, b, op, syntax]);

  // quick-insert keys for the foot (') and inch (") marks: typed at the caret of the field that was last used
  const [getLast, setLast] = useBox<FieldId>('a');
  const [getSels, setSels] = useBox<Record<FieldId, Sel>>({ a: { start: 0, end: 0 }, b: { start: 0, end: 0 } });
  const refA = useRef<FieldInput>(null);
  const refB = useRef<FieldInput>(null);
  const [forced, setForced] = useState<{ field: FieldId; sel: Sel } | null>(null);
  const mark = (ch: string) => {
    const field = getLast();
    const r = insertAt(field === 'a' ? a : b, getSels()[field], ch);
    (field === 'a' ? setA : setB)(r.text);
    const sel = { start: r.cursor, end: r.cursor };
    setSels({ ...getSels(), [field]: sel });
    setForced({ field, sel });
    (field === 'a' ? refA : refB).current?.focus(); // a key outside the field can take focus away on some systems
  };
  const fieldProps = (field: FieldId) => ({
    keyboardType: LENGTH_KEYBOARD,
    inputAccessoryViewID: MARKS_ID,
    onFocus: () => { setLast(field); },
    onSelectionChange: (e: { nativeEvent: { selection: Sel } }) => {
      setSels({ ...getSels(), [field]: e.nativeEvent.selection });
      if (forced?.field === field) setForced(null);
    },
    selection: forced?.field === field ? forced.sel : undefined,
  });
  const markKeys = (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Key label="'" onPress={() => mark("'")} accessibilityLabel={t('build.footMark')} kind="op" digits style={{ flexGrow: 0, flexShrink: 0, flexBasis: 'auto', width: 64, minHeight: 44 }} />
      <Key label={'"'} onPress={() => mark('"')} accessibilityLabel={t('build.inchMark')} kind="op" digits style={{ flexGrow: 0, flexShrink: 0, flexBasis: 'auto', width: 64, minHeight: 44 }} />
    </View>
  );

  // the ruler's cursor was dragged (or nudged by a screen reader): rewrite the field it stands for
  const onTarget = (target: Rat) => {
    const r = retarget({ aText: a, bText: b, op, target, den, syntax });
    if (!r) return;
    if (r.field === 'a') setA(r.text); else setB(r.text);
  };
  const dec = (r: Rat, places: number) => formatRatDecimal(r, places, syntax);

  // "5' 3 3/8\" + 2' 4 1/2\"" from the "?" sheet fills both lengths and the operator
  const applyExample = (ex: ModuleExample) => {
    const b = parseBinaryExample(ex.text);
    if (!b || (b.op !== '+' && b.op !== '-')) return;
    setA(b.a); setB(b.b); setOp(b.op);
  };

  const readout = res.status === 'ok' ? readoutText(res.fi, { ft: t('build.ft'), in: t('build.in') }) : '';

  return (
    <Screen title={t('build.title')} moduleId="build" onExample={applyExample}>
      <Text variant="small" tone="soft" style={{ marginBottom: 12 }}>{t('build.enter')}</Text>
      <Field label={t('build.first')} value={a} onChangeText={setA} placeholder={t('build.placeholderA')} digits invalid={res.status === 'error' && res.which === 'a'} inputRef={refA} {...fieldProps('a')} />
      <Row style={{ marginBottom: 8 }}>
        <Pill label={t('build.add')} selected={op === '+'} onPress={() => setOp('+')} />
        <Pill label={t('build.subtract')} selected={op === '-'} onPress={() => setOp('-')} />
      </Row>
      <Field label={t('build.second')} value={b} onChangeText={setB} placeholder={t('build.placeholderB')} digits invalid={res.status === 'error' && res.which === 'b'} inputRef={refB} {...fieldProps('b')} />
      {Platform.OS === 'ios' ? (
        <InputAccessoryView nativeID={MARKS_ID}>
          <View style={{ backgroundColor: th.bg, paddingHorizontal: 8, paddingVertical: 4, borderTopWidth: 1, borderColor: th.inkSoft }}>{markKeys}</View>
        </InputAccessoryView>
      ) : process.env.EXPO_PUBLIC_SHOT === '1' ? null : ( // store pictures show the iPhone, where these sit above the keyboard
        <View style={{ marginBottom: 8, alignSelf: 'flex-start' }}>{markKeys}</View>
      )}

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
        <ResultLand resultKey={`${res.total.toString()}|${den}`} minHeight={360}>
          <Card fill={fill} style={{ padding: 16 }}>
            <Text variant="small" tone="soft">{t('build.result')}</Text>
            <View
              style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}
              accessible
              accessibilityLabel={readout}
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
            {seg ? (
              <View style={{ marginTop: 8 }}>
                <Ruler a={seg.a} b={seg.b} total={seg.total} op={op} den={den} valueText={readout} onTarget={onTarget} />
              </View>
            ) : null}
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
          <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
            <ShareLink
              card={{
                tool: 'build',
                title: t('build.title'),
                lines: [
                  { label: t('build.first'), value: a.trim() },
                  ...(b.trim() ? [{ label: op === '+' ? t('build.add') : t('build.subtract'), value: b.trim() }] : []),
                  { label: t('build.result'), value: readout, big: true },
                ],
                note: res.fi.exact ? undefined : t('build.nearest', { den }),
              }}
            />
          </View>
        </ResultLand>
      )}
    </Screen>
  );
}

export default withTool('build', Build);
