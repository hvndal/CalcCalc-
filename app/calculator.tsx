import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { calculate } from '../src/engine/parse';
import { formatValue } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { shotStr } from '../src/shot/params';
import { geometry, motion } from '../src/design/tokens';
import { ModuleHeader } from '../src/modules/switcher/ModuleHeader';
import { Art, Card, DecimalView, Key, OnFill, Press, ResultLand, ShareLink, Text, useMotionMode, useTheme, withTool } from '../src/ui';
import { decimalSpoken } from '../src/ui/decimalText';
import type { ShareCard } from '../src/features/share';
import { ExactView } from '../src/ui/Fraction';
import { feel } from '../src/feel/feel';
import { fitExactSize } from '../src/ui/fitExact';
import { useMode } from '../src/features/mode';
import { StepsLink, useSteps, WorkingLines } from '../src/modules/steps/Steps';
import { ballparkText, whyCardFor, type WhyCard } from '../src/modules/assist';
import { WhySheet } from '../src/modules/assist/WhySheet';
import { deleteLast, equalsFeel, equalsPlan, errorKey, SHAKE_STEPS } from '../src/modules/calculator/entry';
import type { CalcErrorCode } from '../src/engine/value';
import { ScreenBackground } from '../src/ui/Gradient';
import { heroNumberColor, resultSheen } from '../src/ui/gradientPlan';

/** Calm view: the word printed under each of these keys (assist.key.*). Keys not listed get no word. */
const KEY_WORD: Record<string, string> = { '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divide', '/': 'over', '%': 'percent', '( )': 'brackets', '=': 'equals', AC: 'clear', DEL: 'delete' };

/** `tw`: set the label in the typewriter face (in the pixel face "AC" reads as "A0" and "( )" as "{ }"). */
type KeyDef = { l: string; ins?: string; kind?: 'num' | 'op' | 'primary' | 'ghost'; fn?: 'ac' | 'del' | 'eq' | 'mixed'; tw?: boolean };

const tell = { mass: motion.tell.mass, stiffness: motion.tell.stiffness, damping: motion.tell.damping };
const settle = { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping };

/**
 * Something that arrives when `resultKey` changes: it can start a little big (`scale`), low (`rise`) and after a wait
 * (`delayMs`), then settles with the tell spring (tier 3). A change of `skipOn` (the next key typed) cuts it to rest at
 * once. Only with full motion; in every other mode the child is simply there, at rest.
 */
function Arrive({ resultKey, skipOn, scale = 1, rise = 0, delayMs = 0, style, children }: {
  resultKey: unknown; skipOn: unknown; scale?: number; rise?: number; delayMs?: number; style?: React.ComponentProps<typeof Animated.View>['style']; children: React.ReactNode;
}) {
  const mode = useMotionMode();
  const v = useSharedValue(1); // 1 = at rest
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return;
    cancelAnimation(v); v.set(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipOn]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (mode !== 'full') { cancelAnimation(v); v.set(1); return; }
    v.set(0);
    v.set(withDelay(delayMs, withSpring(1, tell)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultKey]);
  const a = useAnimatedStyle(() => {
    const p = v.get();
    return {
      opacity: rise ? Math.min(Math.max(p, 0), 1) : 1,
      transform: [{ translateY: rise * (1 - p) }, { scale: 1 + (scale - 1) * (1 - p) }],
    };
  });
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/** A 2 pt sideways shake, once each time `n` goes up. Only with full motion; the next key cuts it to rest at once. */
function Shake({ n, skipOn, style, children }: { n: number; skipOn: unknown; style?: React.ComponentProps<typeof Animated.View>['style']; children: React.ReactNode }) {
  const mode = useMotionMode();
  const x = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return;
    cancelAnimation(x); x.set(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipOn]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (mode !== 'full' || n === 0) { cancelAnimation(x); x.set(0); return; }
    x.set(withSequence(...SHAKE_STEPS.map((to) => withTiming(to, { duration: 45, easing: Easing.linear }))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/** Decoration that leaves with a fade instead of a cut. Calm and screenshot builds change at once. */
function FadeOut({ shown, to, children }: { shown: boolean; to: number; children: React.ReactNode }) {
  const mode = useMotionMode();
  const o = useSharedValue(shown ? to : 0);
  useEffect(() => {
    const target = shown ? to : 0;
    o.set(mode === 'full' || mode === 'reduced'
      ? withTiming(target, { duration: 160, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never })
      : target);
  }, [shown, to, mode, o]);
  const a = useAnimatedStyle(() => ({ opacity: o.get() }));
  return (
    <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[{ position: 'absolute', start: 10, bottom: 8 }, a]}>
      {children}
    </Animated.View>
  );
}

const SEG = 50;
/** The fraction / mixed-number switch, drawn as a two-state pill: both forms are always visible and the lit one slides. */
function FormSwitch({ mixed, onToggle, label }: { mixed: boolean; onToggle: () => void; label: string }) {
  const { t, accent, fill } = useTheme();
  const mode = useMotionMode();
  const sel = useSharedValue(mixed ? 1 : 0);
  useEffect(() => {
    const to = mixed ? 1 : 0;
    sel.set(mode === 'full' ? withSpring(to, settle) : to);
  }, [mixed, mode, sel]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: Math.min(Math.max(sel.get(), 0), 1) * SEG }] }));
  return (
    <Press
      kind="select"
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: mixed }}
      onPress={onToggle}
      style={{ minHeight: geometry.hit, minWidth: geometry.hit, justifyContent: 'center', alignItems: 'flex-end' }}
    >
      <View style={{ width: SEG * 2, height: 30, flexDirection: 'row', borderRadius: geometry.radius.pill, borderWidth: geometry.borderThin, borderColor: t.border, backgroundColor: fill, overflow: 'hidden' }}>
        <Animated.View style={[{ position: 'absolute', start: 0, top: 0, bottom: 0, width: SEG, borderRadius: geometry.radius.pill, backgroundColor: accent }, knob]} />
        <OnFill.Provider value={mixed}>
          <View style={{ width: SEG, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="small" tone={mixed ? 'ink' : 'onAccent'}>3/2</Text>
          </View>
        </OnFill.Provider>
        <OnFill.Provider value={!mixed}>
          <View style={{ width: SEG, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="small" tone={mixed ? 'onAccent' : 'ink'}>1 ½</Text>
          </View>
        </OnFill.Provider>
      </View>
    </Press>
  );
}

function Calculator() {
  const { t } = useTranslation();
  const { fill, colorwayId } = useTheme();
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  const [expr, setExpr] = useState(shotStr('expr', '1/3 + 1/6'));
  const [mixed, setMixed] = useState(false);
  const [committed, setCommitted] = useState(false);
  // the sum behind the answer on screen, kept after "=" so its working can still be shown
  const [lastSum, setLastSum] = useState('');
  const [landed, setLanded] = useState(0); // counts presses of = that gave an answer; the answer lands each time
  // the failure a press of = ran into. Only "=" says a line is wrong: any other key clears it, and while typing nothing is marked
  const [err, setErr] = useState<{ code: CalcErrorCode } | null>(null);
  const [shakes, setShakes] = useState(0);
  const [why, setWhy] = useState<{ symbol: string; why: WhyCard } | null>(null);
  const mode = useMode();

  const res = useMemo(() => calculate(expr, { syntax }), [expr, syntax]);
  const shown = res.ok ? formatValue(res.value, syntax, { mixed }) : null;
  const steps = useSteps(committed ? lastSum : expr, syntax);
  // study writes the working into the display; calm adds a rough answer beside the exact one
  const working = mode.space === 'study' && steps && !committed ? steps : null;
  const rough = mode.calm && res.ok ? ballparkText(res.value, syntax) : null;

  // the share card shows what the display shows: the sum as typed, the exact answer, its decimal
  const share: ShareCard | null = shown && expr.trim() ? {
    tool: 'calculator',
    title: t('tools.calculator.name'),
    lines: [
      ...(committed ? [] : [{ value: expr }]),
      { label: committed ? undefined : t('calc.answer'), value: shown.plain, big: true },
    ],
  } : null;

  // a long answer gets smaller digits so none are cut off; past the smallest size it scrolls sideways
  const { width } = useWindowDimensions();
  const displayWidth = Math.min(width, 520) - 40 - 32 - 9; // screen padding, card padding, border and shadow
  const exactSize = shown ? fitExactSize(shown.exact, 40, displayWidth) : 40;
  const shareSize = shown ? fitExactSize(shown.exact, 34, Math.min(360, width - 40) - 65 - (committed ? 0 : 76)) : 34;

  const roomForArt = !working && expr.length <= 14 && (shown?.plain.length ?? 0) <= 9;
  // after "=" the typed sum stays on the expression line and the answer sits below it
  const line = committed ? lastSum : expr;

  const dec = syntax.decimal;
  const rows: KeyDef[][] = [
    [{ l: 'AC', fn: 'ac', kind: 'ghost', tw: true }, { l: 'DEL', fn: 'del', kind: 'ghost', tw: true }, { l: '( )', ins: '(', kind: 'op', tw: true }, { l: '%', ins: '%', kind: 'op' }, { l: '÷', ins: '÷', kind: 'op' }],
    [{ l: '7' }, { l: '8' }, { l: '9' }, { l: '×', ins: '×', kind: 'op' }],
    [{ l: '4' }, { l: '5' }, { l: '6' }, { l: '−', ins: '−', kind: 'op' }],
    [{ l: '1' }, { l: '2' }, { l: '3' }, { l: '+', ins: '+', kind: 'op' }],
    [{ l: '0' }, { l: dec, ins: dec }, { l: '/', ins: '/', kind: 'op' }, { l: '=', fn: 'eq', kind: 'primary' }],
  ];

  const press = (k: KeyDef) => {
    if (k.fn === 'eq') {
      // exactly one haptic for this press: the key is silent on touch-down (feelOnDown) and the outcome decides which one
      const plan = equalsPlan(res);
      feel(equalsFeel(plan));
      if (plan.kind === 'answer' && res.ok && shown) {
        setErr(null);
        if (!committed) setLastSum(expr);
        setExpr(shown.plain); setCommitted(true); setLanded((n) => n + 1);
        // the answer, then its decimal in words when it is not a whole number. iOS has no live region that speaks it,
        // so it is announced here; Android speaks it through the polite live region below, and announcing it too would say it twice
        const whole = shown.exact.type === 'integer' || shown.exact.type === 'approx';
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(whole ? shown.plain : `${shown.plain}, ${decimalSpoken(shown.decimal, (k, v) => t(k, v ?? {}))}`);
      } else if (plan.kind === 'error') {
        setErr({ code: plan.code }); setShakes((n) => n + 1);
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(mode.calm ? t('assist.unfinished') : t(errorKey(plan.code)));
      }
      return;
    }
    setErr(null);
    if (k.fn === 'ac') { setExpr(''); setCommitted(false); return; }
    if (k.fn === 'del') { setExpr((e) => deleteLast(e)); setCommitted(false); return; }
    let ins = k.ins ?? k.l;
    if (ins === '(') {
      const open = (expr.match(/\(/g) ?? []).length - (expr.match(/\)/g) ?? []).length;
      ins = open > 0 && /[\d)%]$/.test(expr) ? ')' : '(';
    }
    // typing a digit after a result starts fresh; an operator continues from it
    if (committed && /\d/.test(ins)) setExpr(ins); else setExpr((e) => e + ins);
    setCommitted(false);
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScreenBackground />
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <ModuleHeader moduleId="calculator" onExample={(ex) => { setExpr(ex.text); setCommitted(false); setErr(null); }} />
        <WhySheet card={why} onClose={() => setWhy(null)} onTry={(example) => { setExpr(example); setCommitted(false); setErr(null); }} />
      </View>
      <View style={{ padding: 20, flex: 1 }}>
        <Card fill={fill} gradient={resultSheen(colorwayId)} style={{ padding: 16, minHeight: 190, justifyContent: 'space-between' }}>
          {/* decoration only: it goes away as soon as the sum or the answer needs the room */}
          <FadeOut shown={roomForArt} to={0.55}>
            <Art kind="calculator" size={62} />
          </FadeOut>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <Text variant="digitsSmall" style={{ fontFamily: 'CourierPrime_400Regular' }} accessibilityLabel={line}>{line || '0'}</Text>
          </ScrollView>
          {working ? <WorkingLines steps={working} /> : null}
          {/* polite once "=" has given an answer or named a failure: while typing, the preview would be read on every key */}
          <View style={{ alignItems: 'flex-end' }} accessibilityLiveRegion={committed || err ? 'polite' : 'none'}>
            <Shake n={shakes} skipOn={expr} style={{ alignSelf: 'stretch', alignItems: 'flex-end' }}>
              {shown ? (
                <>
                  {/* the box keeps its height while results change; the answer lands in it. Typing the next key cuts the landing short */}
                  <ResultLand resultKey={landed} skipOn={expr} minHeight={Math.ceil(exactSize * 1.25)} style={{ alignSelf: 'stretch' }}>
                    <Arrive resultKey={landed} skipOn={expr} scale={motion.land.scale} style={{ alignSelf: 'stretch', transformOrigin: 'right bottom' }}>
                      {/* starts at the leading digits; a number too long even at the smallest size scrolls, it is never clipped */}
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ alignSelf: 'stretch' }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
                        <ExactView form={shown.exact} size={exactSize} color={heroNumberColor(colorwayId)} />
                      </ScrollView>
                    </Arrive>
                  </ResultLand>
                  {shown.exact.type !== 'integer' && shown.exact.type !== 'approx' ? (
                    // the exact form lands first; the decimal follows a beat later
                    <Arrive resultKey={landed} skipOn={expr} rise={6} delayMs={90}>
                      <DecimalView decimal={shown.decimal} />
                    </Arrive>
                  ) : null}
                  {rough ? <Text variant="small" tone="soft">{t('assist.about', { n: rough })}</Text> : null}
                </>
              ) : err && !mode.calm ? (
                // only "=" marks a line wrong, and it says why in words
                <Text variant="small" tone="danger">{t(errorKey(err.code))}</Text>
              ) : expr ? (
                // typing, or the calm view: an unfinished line is described, never marked wrong and never in the error colour
                <Text variant="small" tone="soft">{mode.calm ? t('assist.unfinished') : t('calc.typing')}</Text>
              ) : null}
            </Shake>
          </View>
        </Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
          {/* an empty View keeps the fraction switch at the end when there is nothing to share yet */}
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 16 }}>
            {share ? <ShareLink card={share} hero={shown ? <ExactView form={shown.exact} size={shareSize} /> : undefined} /> : null}
            <StepsLink steps={steps} answer={committed ? expr : shown?.plain ?? ''} mode={mode} />
          </View>
          <FormSwitch mixed={mixed} onToggle={() => setMixed((m) => !m)} label={t('calc.mixedForm')} />
        </View>
        {mode.calm ? <Text variant="micro" tone="soft" style={{ textAlign: 'center' }}>{t('assist.why.hold')}</Text> : null}
        <View style={{ flex: 1, marginTop: mode.calm ? 2 : 8 }}>
          {rows.map((r, i) => (
            <View key={i} style={{ flex: 1, flexDirection: 'row' }}>
              {r.map((k) => {
                // calm view only adds to a key (a word, a long press); it never moves, removes or changes one
                const word = mode.calm && KEY_WORD[k.l] ? t(`assist.key.${KEY_WORD[k.l]}`) : undefined;
                const card = mode.calm ? whyCardFor(k.l) : null;
                return (
                  <Key
                    key={k.l}
                    label={k.l}
                    kind={k.kind}
                    digits={k.tw || /\d/.test(k.l)}
                    sub={word}
                    accessibilityLabel={word ?? (k.fn === 'del' ? t('calc.delete') : undefined)}
                    feelOnDown={k.fn !== 'eq'}
                    onLongPress={card ? () => setWhy({ symbol: k.l, why: card }) : undefined}
                    onPress={() => press(k)}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

export default withTool('calculator', Calculator);
