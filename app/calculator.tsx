import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, ScrollView, useWindowDimensions, View, type TextStyle } from 'react-native';
import { router } from 'expo-router';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { calculate } from '../src/engine/parse';
import { formatValue } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { shotStr } from '../src/shot/params';
import { geometry, motion } from '../src/design/tokens';
import { HowItWorks } from '../src/modules/switcher/HowItWorks';
import { ModuleSwitcher } from '../src/modules/switcher/ModuleSwitcher';
import { takePendingExample } from '../src/modules/pending';
import { getModule } from '../src/modules/registry';
import { isRtl } from '../src/i18n/fontPolicy';
import { DecimalView, Key, OnFill, Press, ResultLand, Text, useMotionMode, useTheme, withTool } from '../src/ui';
import { GlassChip } from '../src/ui/Glass';
import { TRAVEL, flightOffset } from '../src/ui/answerTravel';
import { decimalSpoken } from '../src/ui/decimalText';
import type { ShareCard } from '../src/features/share';
import { ExactView } from '../src/ui/Fraction';
import { feel } from '../src/feel/feel';
import { fitChars, fitExactSize } from '../src/ui/fitExact';
import { useMode } from '../src/features/mode';
import { useReviewPrompt } from '../src/features/reviewPrompt';
import { StepsLink, useSteps, WorkingLines } from '../src/modules/steps/Steps';
import { ballparkText, whyCardFor, type WhyCard } from '../src/modules/assist';
import { WhySheet } from '../src/modules/assist/WhySheet';
import { deleteLast, equalsFeel, equalsPlan, errorKey, SHAKE_STEPS } from '../src/modules/calculator/entry';
import { decimalHero, negateExpr, percentLine } from '../src/modules/calculator/answerLine';
import { useCalcHistory } from '../src/modules/calculator/historyStore';
import { HistoryPill, HistorySheet } from '../src/modules/calculator/HistorySheet';
import { ResultActions } from '../src/modules/calculator/ResultActions';
import { ResultCard } from '../src/modules/calculator/ResultCard';
import { ViewToggle, type AnswerView } from '../src/modules/calculator/ViewToggle';
import type { CalcErrorCode } from '../src/engine/value';
import { ScreenBackground } from '../src/ui/Gradient';
import { heroNumberColor, resultSheen } from '../src/ui/gradientPlan';
import type { HistoryEntry } from '../src/modules/calculator/history';

/** Calm view: the word printed under each of these keys (assist.key.*). Keys not listed get no word. */
const KEY_WORD: Record<string, string> = { '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divide', '/': 'over', '%': 'percent', '( )': 'brackets', '=': 'equals', AC: 'clear', DEL: 'delete', '±': 'negate' };

/** `tw`: set the label in the typewriter face (in the pixel face "AC" reads as "A0" and "( )" as "{ }"). */
type KeyDef = { l: string; ins?: string; kind?: 'num' | 'op' | 'primary' | 'ghost' | 'danger'; fn?: 'ac' | 'del' | 'eq' | 'neg'; tw?: boolean };

const tell = { mass: motion.tell.mass, stiffness: motion.tell.stiffness, damping: motion.tell.damping };
const settle = { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping };

/**
 * Something that arrives when `resultKey` changes: it can start a little big (`scale`), low (`rise`) and after a wait
 * (`delayMs`), then settles with the tell spring (tier 3). A change of `skipOn` (the next key typed) cuts it to rest at
 * once. Only with full motion; in every other mode the child is simply there, at rest.
 */
function Arrive({ resultKey, skipOn, scale = 1, rise = 0, delayMs = 0, spring = tell, style, children }: {
  resultKey: unknown; skipOn: unknown; scale?: number; rise?: number; delayMs?: number; spring?: { mass: number; stiffness: number; damping: number }; style?: React.ComponentProps<typeof Animated.View>['style']; children: React.ReactNode;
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
    v.set(withDelay(delayMs, withSpring(1, spring)));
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

/** Hands over the example chosen on Home, once, when the screen first shows (what the shared header does for other screens). */
function PendingExample({ onExample }: { onExample: (text: string) => void }) {
  const { t } = useTranslation();
  useEffect(() => {
    const index = takePendingExample('calculator');
    if (index !== null) onExample(t(getModule('calculator').examples[index]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

/** Layout numbers shared by the card and the flight of the answer (see flightOffset). */
const CARD_PAD = 16 + 2; // padding and the 2 pt border
const LABEL_H = 44; // the label row above the answer: the "Exact answer" label and the mixed-number switch

function Calculator() {
  const { t, i18n: i18nHook } = useTranslation();
  const { fill, colorwayId } = useTheme();
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  const [expr, setExpr] = useState(shotStr('expr', '1/3 + 1/6'));
  const [mixed, setMixed] = useState(false);
  // the big number: the exact form first, or the decimal ("tap to flip")
  const [view, setView] = useState<AnswerView>('exact');
  const [committed, setCommitted] = useState(false);
  // the sum behind the answer on screen, kept after "=" so its working can still be shown
  const [lastSum, setLastSum] = useState('');
  const [landed, setLanded] = useState(0); // counts presses of = that gave an answer; the answer lands each time
  // the failure a press of = ran into. Only "=" says a line is wrong: any other key clears it, and while typing nothing is marked
  const [err, setErr] = useState<{ code: CalcErrorCode } | null>(null);
  const [shakes, setShakes] = useState(0);
  const [why, setWhy] = useState<{ symbol: string; why: WhyCard } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const history = useCalcHistory((s) => s.entries);
  const addHistory = useCalcHistory((s) => s.add);
  const removeHistory = useCalcHistory((s) => s.remove);
  const clearHistory = useCalcHistory((s) => s.clear);
  const mode = useMode();
  const review = useReviewPrompt();
  // a task chosen on Home arrives with its example: fill it in once, on first show
  const loadExample = (text: string) => { review.cancel(); setExpr(text); setCommitted(false); setErr(null); };

  const res = useMemo(() => calculate(expr, { syntax }), [expr, syntax]);
  const shown = res.ok ? formatValue(res.value, syntax, { mixed }) : null;
  const steps = useSteps(committed ? lastSum : expr, syntax);
  // study writes the working into the display; calm adds a rough answer beside the exact one
  const working = mode.space === 'study' && steps && !committed ? steps : null;
  const rough = mode.calm && res.ok ? ballparkText(res.value, syntax) : null;
  // after "=" the typed sum stays on the expression line and the answer sits in the card
  const line = committed ? lastSum : expr;
  const fractional = shown?.exact.type === 'fraction' || shown?.exact.type === 'mixed';
  const wholeExact = shown?.exact.type === 'integer' || shown?.exact.type === 'approx';
  // "= 87.5%" next to the decimal, only for a fraction whose percentage ends
  const pct = useMemo(() => {
    if (!shown || !fractional || !line.trim()) return null;
    const r = calculate(`(${line})×100`, { syntax });
    return r.ok ? percentLine(formatValue(r.value, syntax).decimal) : null;
  }, [shown, fractional, line, syntax]);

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
  const { width, height } = useWindowDimensions();
  const displayWidth = Math.min(width, 520) - 40 - 32 - 9; // screen padding, card padding, border and shadow
  const heroText = shown ? decimalHero(shown.decimal) : '';
  const exactSize = shown ? (view === 'decimal' ? fitChars(heroText.length, 48, displayWidth, 16) : fitExactSize(shown.exact, 48, displayWidth)) : 48;
  const shareSize = shown ? fitExactSize(shown.exact, 34, Math.min(360, width - 40) - 65 - (committed ? 0 : 76)) : 34;
  const resultH = Math.ceil(exactSize * 1.25);

  // where the answer starts its flight: on the expression line. Measured, so it follows the layout on every phone
  const [lineBox, setLineBox] = useState({ y: 0, h: 40 });
  // the expression scrolls to its newest characters whenever it grows (the start would be off-screen)
  const exprRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [cardY, setCardY] = useState(0);
  const fromY = flightOffset({ lineY: lineBox.y, lineH: lineBox.h, cardY, cardPad: CARD_PAD, labelH: LABEL_H, childH: resultH });
  const progress = useSharedValue<number>(TRAVEL.rest); // the answer's flight, also read by the card's growing shadow

  const dec = syntax.decimal;
  // 4 x 5 keypad as drawn in Figma. Brackets and the fraction bar sit on the small keys beside the exact / decimal switch.
  const rows: KeyDef[][] = [
    [{ l: 'AC', fn: 'ac', kind: 'danger', tw: true }, { l: 'DEL', fn: 'del', kind: 'op', tw: true }, { l: '%', ins: '%', kind: 'op' }, { l: '÷', ins: '÷', kind: 'op' }],
    [{ l: '7' }, { l: '8' }, { l: '9' }, { l: '×', ins: '×', kind: 'op' }],
    [{ l: '4' }, { l: '5' }, { l: '6' }, { l: '−', ins: '−', kind: 'op' }],
    [{ l: '1' }, { l: '2' }, { l: '3' }, { l: '+', ins: '+', kind: 'op' }],
    [{ l: '±', fn: 'neg', kind: 'op', tw: true }, { l: '0' }, { l: dec, ins: dec }, { l: '=', fn: 'eq', kind: 'primary' }],
  ];
  const sideKeys: KeyDef[] = [{ l: '( )', ins: '(', kind: 'op', tw: true }, { l: '/', ins: '/', kind: 'op' }];

  const press = (k: KeyDef) => {
    if (k.fn === 'eq') {
      // exactly one haptic for this press: the key is silent on touch-down (feelOnDown) and the outcome decides which one
      const plan = equalsPlan(res);
      feel(equalsFeel(plan));
      if (plan.kind === 'answer' && res.ok && shown) {
        setErr(null);
        const sum = committed ? lastSum : expr;
        if (!committed) setLastSum(expr);
        if (sum.trim() && sum.trim() !== shown.plain) addHistory(sum, shown.plain);
        setExpr(shown.plain); setCommitted(true); setLanded((n) => n + 1);
        // a success moment for the review rules: a fresh sum that gave an answer (pressing = again on a shown answer does not count)
        if (!committed && sum.trim() !== shown.plain) review.success();
        // the answer, then its decimal in words when it is not a whole number. iOS has no live region that speaks it,
        // so it is announced here; Android speaks it through the polite live region below, and announcing it too would say it twice
        const whole = shown.exact.type === 'integer' || shown.exact.type === 'approx';
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(whole ? shown.plain : `${shown.plain}, ${decimalSpoken(shown.decimal, (k, v) => t(k, v ?? {}))}`);
      } else if (plan.kind === 'error') {
        review.cancel();
        setErr({ code: plan.code }); setShakes((n) => n + 1);
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(mode.calm ? t('assist.unfinished') : t(errorKey(plan.code)));
      }
      return;
    }
    setErr(null);
    review.cancel(); // any other key: the person is still typing
    if (k.fn === 'ac') { setExpr(''); setCommitted(false); return; }
    if (k.fn === 'del') { setExpr((e) => deleteLast(e)); setCommitted(false); return; }
    if (k.fn === 'neg') { setExpr((e) => negateExpr(e)); setCommitted(false); return; }
    let ins = k.ins ?? k.l;
    if (ins === '(') {
      const open = (expr.match(/\(/g) ?? []).length - (expr.match(/\)/g) ?? []).length;
      ins = open > 0 && /[\d)%]$/.test(expr) ? ')' : '(';
    }
    // typing a digit after a result starts fresh; an operator continues from it
    if (committed && /\d/.test(ins)) setExpr(ins); else setExpr((e) => e + ins);
    setCommitted(false);
  };

  const useEntry = (e: HistoryEntry) => { review.cancel(); setExpr(e.expr); setCommitted(false); setErr(null); setHistoryOpen(false); };
  const arrow = isRtl(i18nHook.language) ? '→' : '←';
  // a workspace opened by a deep link has nothing to go back to: land on the toolbox instead
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const renderKey = (k: KeyDef, style?: React.ComponentProps<typeof Key>['style']) => {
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
        accessibilityLabel={word ?? (k.fn === 'del' ? t('calc.delete') : k.fn === 'neg' ? t('calc.negate') : undefined)}
        feelOnDown={k.fn !== 'eq'}
        invite={k.fn === 'eq' && !!expr.trim() && !committed}
        style={style}
        onLongPress={card ? () => setWhy({ symbol: k.l, why: card }) : undefined}
        onPress={() => press(k)}
      />
    );
  };

  const exprFont: TextStyle = { fontFamily: 'CourierPrime_700Bold', fontSize: 26, lineHeight: 32 };
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScreenBackground />
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        {/* the top row: back, the module pill and "?" (where you are, other workspaces, how it works), and History */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <GlassChip onPress={back} accessibilityLabel={t('home.title')} style={{ marginEnd: 8 }}>
            <Text variant="small" tone="accent">{arrow}</Text>
          </GlassChip>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
            <ModuleSwitcher moduleId="calculator" />
            <HowItWorks moduleId="calculator" onExample={(ex) => loadExample(ex.text)} />
          </View>
          <View style={{ flex: 1 }} />
          <HistoryPill onPress={() => setHistoryOpen(true)} />
        </View>
        <PendingExample onExample={loadExample} />
        <WhySheet card={why} onClose={() => setWhy(null)} onTry={loadExample} />
        <HistorySheet visible={historyOpen} onClose={() => setHistoryOpen(false)} entries={history} onUse={useEntry} onRemove={removeHistory} onClear={clearHistory} />
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, flex: 1 }}>
        {/* the expression line sits ABOVE the card: what was typed stays here, and the answer flies from it into the card */}
        <View
          onLayout={(e) => setLineBox({ y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })}
          style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40, marginBottom: 8 }}
        >
          {line.length <= 11 ? (
            <Text variant="script" tone="accent" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ marginEnd: 12 }}>{t('calc.travelHint')}</Text>
          ) : null}
          <ScrollView ref={exprRef} horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} onContentSizeChange={() => exprRef.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
            <Text variant="digits" style={exprFont} accessibilityLabel={line}>{committed ? `${line} =` : line || '0'}</Text>
          </ScrollView>
        </View>
        <View onLayout={(e) => setCardY(e.nativeEvent.layout.y)}>
          <ResultCard fill={fill} gradient={resultSheen(colorwayId)} progress={progress} style={{ padding: 16, minHeight: height < 700 ? 176 : 200 }}>
            <View style={{ minHeight: LABEL_H, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text variant="small" tone="soft" style={{ flexShrink: 1 }}>{view === 'exact' ? t('calc.exactAnswer') : t('calc.decimalAnswer')}</Text>
              {/* improper or mixed number: stays reachable, now beside the label instead of under the card */}
              {fractional ? <FormSwitch mixed={mixed} onToggle={() => setMixed((m) => !m)} label={t('calc.mixedForm')} /> : null}
            </View>
            {working ? <WorkingLines steps={working} /> : null}
            {/* polite once "=" has given an answer or named a failure: while typing, the preview would be read on every key */}
            <View accessibilityLiveRegion={committed || err ? 'polite' : 'none'}>
              <Shake n={shakes} skipOn={expr} style={{ alignSelf: 'stretch' }}>
                {shown ? (
                  <>
                    {/* the box keeps its height while results change; the answer flies in from the expression line and lands in it.
                        Typing the next key (or touching the box) cuts the flight to its end state */}
                    <ResultLand resultKey={landed} skipOn={expr} minHeight={resultH} travel={{ fromY, progress }} style={{ alignSelf: 'stretch' }}>
                      {/* starts at the leading digits; a number too long even at the smallest size scrolls, it is never clipped */}
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ alignSelf: 'stretch' }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center' }}>
                        {view === 'exact' ? (
                          <ExactView form={shown.exact} size={exactSize} color={heroNumberColor(colorwayId)} />
                        ) : (
                          <Text
                            variant="digits"
                            accessibilityLabel={decimalSpoken(shown.decimal, (k, v) => t(k, v ?? {}))}
                            style={{ fontFamily: 'CourierPrime_700Bold', fontSize: exactSize, lineHeight: exactSize * 1.15, color: heroNumberColor(colorwayId) }}
                          >
                            {heroText}
                          </Text>
                        )}
                      </ScrollView>
                    </ResultLand>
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
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 4, columnGap: 8 }}>
              <View style={{ flexShrink: 1 }}>
                {shown && !wholeExact ? (
                  // the first form lands in the flight; the other follows a beat later and rolls in 8 pt on the settle spring
                  <Arrive resultKey={landed} skipOn={expr} rise={8} delayMs={200} spring={settle}>
                    {view === 'exact' ? (
                      <View style={{ flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', columnGap: 8 }}>
                        <DecimalView decimal={shown.decimal} />
                        {pct ? <Text variant="small">/ {pct}</Text> : null}
                      </View>
                    ) : (
                      <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 4 }}>
                        <Text variant="small">=</Text>
                        <ExactView form={shown.exact} size={20} />
                      </View>
                    )}
                  </Arrive>
                ) : null}
                {rough ? <Text variant="small" tone="soft">{t('assist.about', { n: rough })}</Text> : null}
              </View>
              {/* floating layer: glass on iOS 26, flat paper chips elsewhere */}
              {shown && expr.trim() ? (
                <ResultActions
                  line={line.trim() || shown.plain}
                  answer={shown.plain}
                  card={share}
                  hero={<ExactView form={shown.exact} size={shareSize} />}
                  onSave={() => addHistory(line.trim() || shown.plain, shown.plain, true)}
                />
              ) : null}
            </View>
            <StepsLink steps={steps} answer={committed ? expr : shown?.plain ?? ''} mode={mode} />
          </ResultCard>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
          <ViewToggle value={view} onChange={setView} decimalMark={dec} />
          <Text variant="script" tone="soft" numberOfLines={2} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flex: 1, marginHorizontal: 8, fontSize: 16, lineHeight: 18 }}>{t('calc.flipHint')}</Text>
          {sideKeys.map((k) => renderKey(k, { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', width: 56, height: 48, minHeight: geometry.hit, margin: 2 }))}
        </View>
        {mode.calm ? <Text variant="micro" tone="soft" style={{ textAlign: 'center' }}>{t('assist.why.hold')}</Text> : null}
        {/* the digit grid keeps its left-to-right layout in every language, as every phone keypad does */}
        <View style={{ flex: 1, marginTop: mode.calm ? 2 : 6, direction: 'ltr' }}>
          {rows.map((r, i) => (
            <View key={i} style={{ flex: 1, flexDirection: 'row' }}>
              {r.map((k) => renderKey(k))}
            </View>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

export default withTool('calculator', Calculator);
