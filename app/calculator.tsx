import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, useWindowDimensions, View, type TextStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useLocalSearchParams } from 'expo-router';
import { calculate } from '../src/engine/parse';
import { formatValue } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { toApprox } from '../src/engine/value';
import type { CalcErrorCode } from '../src/engine/value';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { isRtl } from '../src/i18n/fontPolicy';
import { shotStr } from '../src/shot/params';
import { geometry, motion } from '../src/design/tokens';
import { ModuleHeader } from '../src/modules/switcher/ModuleHeader';
import { DecimalView, IconButton, Key, ResultLand, Text, useMotionMode, useTheme, withTool } from '../src/ui';
import { Icon } from '../src/ui/Icon';
import { TRAVEL, flightOffset } from '../src/ui/answerTravel';
import { decimalSpoken } from '../src/ui/decimalText';
import { RepeatingNumber } from '../src/ui/DecimalView';
import type { ShareCard } from '../src/features/share';
import { ExactView } from '../src/ui/Fraction';
import { feel } from '../src/feel/feel';
import { fitChars, fitExactSize } from '../src/ui/fitExact';
import { useMode } from '../src/features/mode';
import { useNumberHelp } from '../src/features/useNumberHelp';
import { useReviewPrompt } from '../src/features/reviewPrompt';
import { useSteps, WorkingLines } from '../src/modules/steps/Steps';
import {
  AnswerWords, copyCheck, CopyCheckNote, fitKeyWord, helpNumber, keyWordKey, PictureButton, placeBands, PlaceBands, RoughAnswer,
  SayButton, ThisNumberSheet, useSay, whyCardFor, type WhyCard,
} from '../src/modules/assist';
import { WhySheet } from '../src/modules/assist/WhySheet';
import { bandsWidth } from '../src/modules/assist/PlaceBands';
import { equalsFeel, equalsPlan, errorKey, isGentle, isUnread, pressKey, SHAKE_STEPS } from '../src/modules/calculator/entry';
import { decimalHero, displayExpr, percentLine } from '../src/modules/calculator/answerLine';
import { useCalcHistory } from '../src/modules/calculator/historyStore';
import { HistorySheet } from '../src/modules/calculator/HistorySheet';
import { HoldMenu, type MenuItem } from '../src/modules/calculator/HoldMenu';
import type { Rect } from '../src/modules/calculator/menuPlace';
import { useResultActions } from '../src/modules/calculator/ResultActions';
import { ResultCard } from '../src/modules/calculator/ResultCard';
import { StepsSheet } from '../src/modules/calculator/StepsSheet';
import { FormSwitch, ViewToggle, type AnswerView } from '../src/modules/calculator/ViewToggle';
import { ScreenBackground } from '../src/ui/Gradient';
import type { HistoryEntry } from '../src/modules/calculator/history';

/** `ins`: what the key types. */
type KeyDef = { l: string; ins?: string; kind?: 'num' | 'op' | 'primary' | 'ghost' | 'danger'; fn?: 'ac' | 'del' | 'eq' | 'neg'; say?: 'openBracket' | 'closeBracket' | 'fraction' | 'power' | 'root' };

/** The row above the keypad. */
const FN_KEYS: KeyDef[] = [
  { l: '(', ins: '(', say: 'openBracket' },
  { l: ')', ins: ')', say: 'closeBracket' },
  { l: 'a/b', ins: '/', say: 'fraction' },
  { l: '^', ins: '^', say: 'power' },
  { l: '√', ins: '√', say: 'root' },
];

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

/** Layout numbers shared by the card and the flight of the answer (see flightOffset). */
const CARD_PAD = 8 + 2; // padding above the label row and the 2 pt border
const TOP_H = geometry.hit; // the label row above the answer: "exact answer" and the a/b | 0.5 control
const EXPR_H = 44;
const GAP = 7; // between key boxes; each key's 3 pt shadow makes it read as 10

function Calculator() {
  const { t } = useTranslation();
  const { t: th, themeId, accentInk } = useTheme();
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  // a sum picked up on Home or in Search arrives in the link
  const params = useLocalSearchParams<{ expr?: string }>();
  const linked = typeof params.expr === 'string' && params.expr ? params.expr : undefined;
  const [expr, setExpr] = useState(linked ?? shotStr('expr', '1/3 + 1/6'));
  const [mixed, setMixed] = useState(false);
  // the big number: the exact form first, or the decimal
  const [view, setView] = useState<AnswerView>('exact');
  const [committed, setCommitted] = useState(false);
  // ± has flipped the answer "=" gave: the next operator still acts on the whole of it
  const [signed, setSigned] = useState(false);
  // the sum behind the answer on screen, kept after "=" so its working can still be shown
  const [lastSum, setLastSum] = useState('');
  const [landed, setLanded] = useState(0); // counts presses of = that gave an answer; the answer lands each time
  // the failure a press of = ran into. Only "=" says a line is wrong: any other key clears it, and while typing nothing is marked
  const [err, setErr] = useState<{ code: CalcErrorCode } | null>(null);
  const [shakes, setShakes] = useState(0);
  const [why, setWhy] = useState<{ symbol: string; why: WhyCard } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const [pictureOpen, setPictureOpen] = useState(false);
  // where the held card is while its menu is open; null when it is closed
  const [held, setHeld] = useState<{ card: Rect; page: { width: number; height: number } } | null>(null);
  const [putAway, setPutAway] = useState(''); // the line whose copy-check note was tapped away
  const history = useCalcHistory((s) => s.entries);
  const addHistory = useCalcHistory((s) => s.add);
  const removeHistory = useCalcHistory((s) => s.remove);
  const clearHistory = useCalcHistory((s) => s.clear);
  const mode = useMode();
  const aids = useNumberHelp();
  const numberHelp = useSettings((s) => s.numberHelp);
  // with either of them on, an unfinished line is never marked wrong
  const gentle = mode.calm || numberHelp;
  const review = useReviewPrompt();
  // a task chosen on Home arrives with its example: fill it in once, on first show
  const loadExample = (text: string) => { review.cancel(); setExpr(text); setCommitted(false); setSigned(false); setErr(null); };
  // the link can change while the screen is already up (during render, so a task's example still wins on first show)
  const [seen, setSeen] = useState(linked);
  if (seen !== linked) {
    setSeen(linked);
    if (linked !== undefined) { setExpr(linked); setCommitted(false); setSigned(false); setErr(null); }
  }

  const res = useMemo(() => calculate(expr, { syntax }), [expr, syntax]);
  const shown = res.ok ? formatValue(res.value, syntax, { mixed }) : null;
  const steps = useSteps(committed ? lastSum : expr, syntax);
  // study writes the working into the display
  const working = mode.space === 'study' && steps && !committed ? steps : null;
  // after "=" the typed sum stays on the expression line and the answer sits in the card
  const line = committed ? lastSum : expr;
  const written = displayExpr(line, syntax);
  const fractional = shown?.exact.type === 'fraction' || shown?.exact.type === 'mixed';
  // the mixed-number switch is only offered where the two forms differ
  const improper = fractional && res.ok && Math.abs(toApprox(res.value)) > 1;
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

  // ---- number help: the number on screen, and what the aids make of it (nothing here changes it)
  const heroText = shown ? decimalHero(shown.decimal) : '';
  const spokenText = view === 'decimal' ? heroText : shown?.plain ?? '';
  const number = shown ? helpNumber(shown, view, syntax) : null;
  // more than three groups would push digits out of the card: the ordinary answer keeps every one of them in sight
  const found = aids.bands && number ? placeBands(number, syntax) : null;
  const bands = found && found.groups.length <= 3 ? found : null;
  // the voice is told when the digits are not the whole value, so it says "repeating" or "about"
  const spokenDecimal = shown && (view === 'decimal' || shown.exact.type === 'approx') ? shown.decimal : null;
  const say = useSay(spokenText, number, spokenDecimal, shown?.plain);
  const helped = numberHelp || aids.words || aids.rough || aids.say;
  const earlier = useMemo(
    () => history.filter((e) => e.expr !== line.trim()).reverse().flatMap((e) => [e.expr, e.answer]),
    [history, line],
  );
  const lookalike = aids.copy && putAway !== line ? copyCheck(line, earlier) : null;

  // ---- sizes. The card keeps one height with help on or off, so no key ever moves; what does not fit scrolls inside it
  const { width, height } = useWindowDimensions();
  // a taller phone gives the card more room; a small one keeps it short so that every key stays 44 pt
  const cardH = height >= 780 ? 224 : 200;
  // the width of the column beside the answer (other form, steps): the answer gets the rest of the row
  const [sideW, setSideW] = useState(0);
  const inner = Math.min(width, 520) - 40 - 28 - 9; // screen padding, card padding, border and shadow
  const buttons = (aids.say && say ? 1 : 0) + (numberHelp ? 1 : 0);
  // three groups need the whole row: the say and picture buttons move under them
  const buttonsBelow = !!bands && (bands.groups.length > 2 || bandsWidth(bands, bands.groups.map((g) => t(g.nameKey, g.under ? { n: g.under } : {}))) > inner - buttons * 52);
  const heroW = inner - (helped ? (buttonsBelow ? 0 : buttons * 52) : sideW ? sideW + 8 : wholeExact ? 0 : 110);
  // study writes its working above the answer, so the answer gets smaller and stays in sight
  const base = working ? (fractional ? 28 : 34) : helped ? (fractional ? 36 : 44) : fractional ? (cardH > 200 ? 60 : 52) : 56;
  const exactSize = !shown ? base : view === 'decimal' ? fitChars(heroText.length, base, heroW, 16) : fitExactSize(shown.exact, base, heroW);
  const shareSize = shown ? fitExactSize(shown.exact, 34, Math.min(360, width - 40) - 65 - (committed ? 0 : 76)) : 34;
  const resultH = Math.ceil(view === 'exact' && fractional ? exactSize * 1.76 + 3 : exactSize * 1.25);

  const beside = helped && view === 'exact' && !bands && (shown?.exact.type === 'fraction' || shown?.exact.type === 'mixed')
    && Math.max(shown.exact.num.length, shown.exact.den.length) <= 2;
  const actions = useResultActions({
    line: line.trim() || shown?.plain || '',
    answer: shown?.plain ?? '',
    card: share,
    hero: shown ? <ExactView form={shown.exact} size={shareSize} /> : null,
    onSave: () => { if (shown) addHistory(line.trim() || shown.plain, shown.plain, true); },
  });

  // where the answer starts its flight: on the expression line. Measured, so it follows the layout on every phone
  const [lineBox, setLineBox] = useState({ y: 0, h: EXPR_H });
  // the expression scrolls to its newest characters whenever it grows (the start would be off-screen)
  const exprRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [cardY, setCardY] = useState(0);
  const fromY = flightOffset({ lineY: lineBox.y, lineH: lineBox.h, cardY, cardPad: CARD_PAD, labelH: TOP_H, childH: resultH });
  const progress = useSharedValue<number>(TRAVEL.rest); // the answer's flight, also read by the card's growing shadow
  // the card's body only clips (and scrolls) when it holds more than fits: otherwise the answer can fly in from outside
  const [body, setBody] = useState({ box: 0, content: 0 });
  const overflows = body.content > body.box + 1;

  // ---- "hold a number"
  const pageRef = useRef<React.ComponentRef<typeof View>>(null);
  const cardRef = useRef<React.ComponentRef<typeof View>>(null);
  const openMenu = useCallback(() => {
    pageRef.current?.measureInWindow((px, py, pw, ph) => {
      cardRef.current?.measureInWindow((x, y, w, h) => {
        feel('open');
        setHeld({ card: { x: x - px, y: y - py, width: w, height: h }, page: { width: pw, height: ph } });
      });
    });
  }, []);
  const closeMenu = useCallback(() => setHeld(null), []);
  // screenshots: ?hold=1 opens the menu once the page has a size
  useEffect(() => {
    if (shotStr('hold', '') !== '1') return;
    const id = setTimeout(openMenu, 600);
    return () => clearTimeout(id);
  }, [openMenu]);

  const items: MenuItem[] = !shown ? [] : [
    { id: 'copy', label: t('calc.menu.copy'), icon: 'copy', onPress: () => { void actions.copy(); } },
    ...(share ? [{ id: 'share', label: t('calc.menu.share'), icon: 'share' as const, onPress: actions.share }] : []),
    { id: 'save', label: t('calc.menu.save'), icon: 'check', onPress: actions.save },
    ...(say ? [{ id: 'say', label: t('assist.sayIt'), icon: 'speaker' as const, onPress: say }] : []),
    { id: 'number', label: t('assist.thisNumber.title'), icon: 'numberline', onPress: () => setPictureOpen(true) },
    ...(steps ? [{ id: 'steps', label: t('calc.showSteps'), icon: 'steps' as const, onPress: () => setStepsOpen(true) }] : []),
  ];

  const dec = syntax.decimal;
  // 4 x 5 keypad. Brackets, the fraction bar, power and root sit in the row above it.
  const rows: KeyDef[][] = [
    [{ l: 'AC', fn: 'ac', kind: 'danger' }, { l: 'DEL', fn: 'del', kind: 'op' }, { l: '%', ins: '%', kind: 'op' }, { l: '÷', ins: '÷', kind: 'op' }],
    [{ l: '7' }, { l: '8' }, { l: '9' }, { l: '×', ins: '×', kind: 'op' }],
    [{ l: '4' }, { l: '5' }, { l: '6' }, { l: '−', ins: '−', kind: 'op' }],
    [{ l: '1' }, { l: '2' }, { l: '3' }, { l: '+', ins: '+', kind: 'op' }],
    [{ l: '±', fn: 'neg', kind: 'op' }, { l: '0' }, { l: dec, ins: dec }, { l: '=', fn: 'eq', kind: 'primary' }],
  ];

  const press = (k: KeyDef) => {
    if (k.fn === 'eq') {
      // exactly one haptic for this press: the key is silent on touch-down (feelOnDown) and the outcome decides which one
      const plan = equalsPlan(res);
      feel(equalsFeel(plan, gentle));
      if (plan.kind === 'answer' && res.ok && shown) {
        setErr(null);
        const sum = committed ? lastSum : expr;
        if (!committed) setLastSum(expr);
        setSigned(false);
        if (sum.trim() && sum.trim() !== shown.plain) addHistory(sum, shown.plain);
        setExpr(shown.plain); setCommitted(true); setLanded((n) => n + 1);
        // a success moment for the review rules: a fresh sum that gave an answer (pressing = again on a shown answer does not count)
        if (!committed && sum.trim() !== shown.plain) review.success();
        // the answer, then its decimal in words when it is not a whole number. iOS has no live region that speaks it,
        // so it is announced here; Android speaks it through the polite live region below, and announcing it too would say it twice
        const whole = shown.exact.type === 'integer' || shown.exact.type === 'approx';
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(whole ? shown.plain : `${shown.plain}, ${decimalSpoken(shown.decimal, (k, v) => t(k, v ?? {}))}`);
      } else if (plan.kind === 'error') {
        const soft = isGentle(plan, gentle);
        review.cancel();
        setErr({ code: plan.code });
        if (!soft) setShakes((n) => n + 1);
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(soft ? t('assist.unfinished') : t(errorKey(plan.code)));
      }
      return;
    }
    setErr(null);
    review.cancel(); // any other key: the person is still typing
    const next = pressKey({ expr, committed, signed }, k.fn ? { fn: k.fn } : { ins: k.ins ?? k.l });
    setExpr(next.expr); setCommitted(next.committed); setSigned(!!next.signed);
  };

  const useEntry = (e: HistoryEntry) => { review.cancel(); setExpr(e.expr); setCommitted(false); setSigned(false); setErr(null); setHistoryOpen(false); };

  const renderKey = (k: KeyDef, fn?: boolean) => {
    // number help only adds to a key (a word, a long press); it never moves, removes, resizes or changes one
    const wordKey = aids.keys ? keyWordKey(k.l) : null;
    const word = wordKey ? t(wordKey) : undefined;
    const card = aids.keys ? whyCardFor(k.l === 'a/b' ? '/' : k.l) : null;
    // the width inside this key: the row split into keys, less the border and the shadow
    const inside = (Math.min(width, 520) - 40 - GAP * (fn ? 4 : 3)) / (fn ? 5 : 4) - 7;
    const fitted = word ? fitKeyWord(word, inside, fn || height < 780 ? 1 : 2) : null;
    // a word too long even set small gives way to a short sign (±) or to none: the key never grows
    const sub = fitted ? word : word && k.fn === 'neg' ? '+/−' : undefined;
    const name = word ?? (k.say ? t(`calc.keys.${k.say}`) : k.fn === 'del' ? t('calc.delete') : k.fn === 'neg' ? t('calc.negate') : undefined);
    return (
      <Key
        key={k.l}
        label={k.l}
        kind={k.kind}
        icon={k.fn === 'del' ? 'backspace' : undefined}
        compact={fn}
        digits
        sub={sub}
        subSize={fitted?.size}
        accessibilityLabel={name}
        accessibilityHint={card ? t('assist.why.hold') : undefined}
        feelOnDown={k.fn !== 'eq'}
        invite={k.fn === 'eq' && !!expr.trim() && !committed}
        style={{ margin: 0 }}
        onLongPress={card ? () => setWhy({ symbol: k.l, why: card }) : undefined}
        onPress={() => press(k)}
      />
    );
  };

  // the accent is not readable on the night paper, so the night theme writes the answer in ink
  const heroColor = themeId === 'carbon' ? th.ink : accentInk;
  const exprFont: TextStyle = { fontFamily: 'CourierPrime_400Regular', fontSize: 24, lineHeight: 30, color: th.inkSoft };
  const bold: TextStyle = { fontFamily: 'CourierPrime_700Bold' };
  const flip = () => setView((v) => (v === 'exact' ? 'decimal' : 'exact'));
  const said = actions.said === 'copied' ? t('calc.copied') : actions.said === 'saved' ? t('calc.saved') : null;

  const answerLabel = !shown ? '' : view === 'decimal' ? decimalSpoken(shown.decimal, (k, v) => t(k, v ?? {})) : shown.plain;
  const hero = !shown ? null : (
    <ResultLand resultKey={landed} skipOn={expr} minHeight={resultH} travel={{ fromY, progress }} style={{ alignSelf: 'stretch' }}>
      {bands ? (
        // a tap flips exact / decimal, holding opens the menu; the "more" button above does the same for anyone who cannot
        <PlaceBands
          bands={bands}
          maxWidth={heroW}
          onPress={flip}
          onLongPress={openMenu}
          hint={t('calc.holdHint')}
          actions={items.map((i) => ({ name: i.id, label: i.label }))}
          onAction={(e) => items.find((i) => i.id === e.nativeEvent.actionName)?.onPress()}
        />
      ) : (
        /* starts at the leading digits; a number too long even at the smallest size scrolls, it is never clipped */
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ alignSelf: 'stretch' }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center' }}>
          <Pressable
            testID="answer"
            onPress={flip}
            onLongPress={openMenu}
            accessible
            accessibilityRole="button"
            accessibilityLabel={answerLabel}
            accessibilityHint={t('calc.holdHint')}
            accessibilityActions={items.map((i) => ({ name: i.id, label: i.label }))}
            onAccessibilityAction={(e) => items.find((i) => i.id === e.nativeEvent.actionName)?.onPress()}
          >
            {view === 'exact' ? (
              <ExactView form={shown.exact} size={exactSize} color={heroColor} />
            ) : shown.decimal.repeat ? (
              <RepeatingNumber decimal={shown.decimal} size={exactSize} color={heroColor} />
            ) : (
              <Text variant="digits" style={[bold, { fontSize: exactSize, lineHeight: exactSize * 1.15, color: heroColor }]}>{heroText}</Text>
            )}
          </Pressable>
        </ScrollView>
      )}
    </ResultLand>
  );

  // what stands where the answer will be while there is none
  const note = shown ? null : err && !gentle ? (
    // only "=" marks a line wrong, and it says why in words
    <Text variant="small" tone="danger">{t(errorKey(err.code))}</Text>
  ) : err && !isUnread(err.code) ? (
    <Text variant="small" tone="soft">{t(errorKey(err.code))}</Text>
  ) : expr ? (
    // typing, or number help / the calm view: an unfinished line is described, never marked wrong
    <Text variant="small" tone="soft">{gentle ? t('assist.unfinished') : t('calc.typing')}</Text>
  ) : null;

  // the other form of the same number: the first lands in the flight, this one follows a beat later
  const other = !shown || wholeExact ? null : (
    <Arrive resultKey={landed} skipOn={expr} rise={8} delayMs={200} spring={settle} style={helped ? { flexShrink: 1, maxWidth: '100%' } : undefined}>
      {view === 'exact' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: helped ? 'flex-start' : 'flex-end', columnGap: 8, direction: 'ltr' }}>
          {shown.decimal.repeat || shown.decimal.ellipsis || shown.decimal.approx ? (
            <DecimalView decimal={shown.decimal} variant="body" />
          ) : (
            <Text variant="digits" tone="soft" accessibilityLabel={decimalSpoken(shown.decimal, (k, v) => t(k, v ?? {}))} style={[bold, { fontSize: shown.decimal.lead.length > 12 ? 16 : 22, lineHeight: 28, writingDirection: 'ltr' }]}>{`= ${shown.decimal.lead}`}</Text>
          )}
          {pct ? <Text variant="small">/ {pct}</Text> : null}
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 4 }}>
          <Text variant="small">=</Text>
          <ExactView form={shown.exact} size={20} />
        </View>
      )}
    </Arrive>
  );
  const form = improper ? <FormSwitch mixed={mixed} onToggle={() => setMixed((m) => !m)} label={t('calc.mixedForm')} /> : null;
  const stepsLink = steps ? (
    <Pressable onPress={() => { feel('open'); setStepsOpen(true); }} accessibilityRole="button" accessibilityLabel={t('calc.showSteps')} style={{ minHeight: geometry.hit, flexDirection: 'row', alignItems: 'center', columnGap: 4 }}>
      <Text variant="small" style={[bold, { color: heroColor }]}>{t('calc.showSteps')}</Text>
      <Icon name="chev-right" />
    </Pressable>
  ) : null;

  const sayAndPicture = shown && buttons ? (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', columnGap: 6 }}>
      {aids.say ? <SayButton text={spokenText} number={number} decimal={spokenDecimal} exact={shown.plain} /> : null}
      {numberHelp ? <PictureButton onPress={() => setPictureOpen(true)} /> : null}
    </View>
  ) : null;

  // ---- what stays put under the scrolling body: "show steps", and in number help the rough answer or the two buttons
  const stepsW = stepsLink ? t('calc.showSteps').length * 7.8 + 28 : 0;
  const rough = shown && res.ok && aids.rough ? <RoughAnswer value={res.value} syntax={syntax} maxWidth={buttonsBelow ? inner : inner - stepsW - 8} /> : null;
  const footLeft = helped ? (buttonsBelow ? sayAndPicture : rough) : null;
  // without number help the link sits beside the answer, unless that column is already full
  const pinSteps = !!stepsLink && (helped || (!working && (!!form || !!pct)));
  const foot = pinSteps || footLeft ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8, minHeight: geometry.hit }}>
      <View style={{ flex: 1 }}>{footLeft}</View>
      {pinSteps ? stepsLink : null}
    </View>
  ) : null;

  return (
    <View ref={pageRef} style={{ flex: 1 }} collapsable={false}>
      <SafeAreaView style={{ flex: 1 }} accessibilityElementsHidden={!!held} importantForAccessibility={held ? 'no-hide-descendants' : 'auto'}>
        <ScreenBackground />
        <View style={{ paddingHorizontal: 20, paddingTop: 4 }}>
          <ModuleHeader
            moduleId="calculator"
            onExample={(ex) => loadExample(ex.text)}
            action={<IconButton icon="history" onPress={() => setHistoryOpen(true)} label={t('calc.history')} testID="header-history" />}
          />
        </View>
        <View style={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8, flex: 1 }}>
          {/* the expression line sits ABOVE the card: what was typed stays here, and the answer flies from it into the card */}
          <View
            onLayout={(e) => setLineBox({ y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })}
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: EXPR_H, marginBottom: 4, columnGap: 8 }}
          >
            <ScrollView ref={exprRef} horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} onContentSizeChange={() => exprRef.current?.scrollToEnd({ animated: false })} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
              <Text variant="digits" style={exprFont} accessibilityLabel={line}>{committed ? `${written} =` : written || '0'}</Text>
            </ScrollView>
          </View>
          <View ref={cardRef} collapsable={false} onLayout={(e) => setCardY(e.nativeEvent.layout.y)}>
            <ResultCard fill={th.surface} progress={progress} style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4, height: cardH }}>
              <View style={{ height: TOP_H, flexDirection: 'row', alignItems: 'center', columnGap: 8 }}>
                {/* the copy check takes the label's place: the sum it asks about keeps its whole line */}
                {lookalike && !said ? (
                  <CopyCheckNote earlier={displayExpr(lookalike, syntax)} onPress={() => setPutAway(line)} style={{ flex: 1 }} />
                ) : (
                  <Text variant="small" tone="soft" numberOfLines={2} maxFontSizeMultiplier={1.2} accessibilityLiveRegion="polite" style={[bold, { flex: 1 }]}>
                    {said ?? (view === 'exact' ? t('calc.exactAnswer') : t('calc.decimalAnswer'))}
                  </Text>
                )}
                {shown ? (
                  <Pressable testID="answer-more" onPress={openMenu} accessibilityRole="button" accessibilityLabel={t('calc.more')} style={{ width: geometry.hit, height: geometry.hit, marginHorizontal: -4, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="more" />
                  </Pressable>
                ) : null}
                <ViewToggle value={view} onChange={setView} decimalMark={dec} />
              </View>
              <View style={{ flex: 1 }}>
                <ScrollView
                  scrollEnabled={overflows}
                  style={[{ flex: 1 }, overflows ? null : { overflow: 'visible' }]}
                  contentContainerStyle={{ flexGrow: 1 }}
                  onLayout={(e) => { const h = e.nativeEvent.layout.height; setBody((b) => (b.box === h ? b : { ...b, box: h })); }}
                  onContentSizeChange={(_w, h) => setBody((b) => (b.content === h ? b : { ...b, content: h }))}
                >
                  {/* polite once "=" has given an answer or named a failure: while typing, the preview would be read on every key */}
                  <View accessibilityLiveRegion={committed || err ? 'polite' : 'none'} style={{ flexGrow: working ? 0 : 1 }}>
                    <Shake n={shakes} skipOn={expr} style={{ alignSelf: 'stretch', flexGrow: 1 }}>
                      {helped ? (
                        <View style={{ flexGrow: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            {/* a fraction is tall and narrow: its other form sits beside it, so the card does not grow */}
                            <View style={beside ? { minWidth: exactSize * (shown?.exact.type === 'mixed' ? 2.4 : 1.6) } : { flex: 1 }}>{hero ?? note}</View>
                            {beside ? <View style={{ flex: 1, alignItems: 'flex-start', rowGap: 4 }}>{other}{form}</View> : null}
                            {buttonsBelow ? null : sayAndPicture}
                          </View>
                          {shown && aids.words ? <AnswerWords number={number} /> : null}
                          {beside || (!other && !form) ? null : (
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 }}>{other}{form}</View>
                          )}
                          {buttonsBelow ? rough : null}
                        </View>
                      ) : (
                        <View style={{ flexGrow: 1, flexDirection: 'row', alignItems: 'stretch', columnGap: 8 }}>
                          <View style={{ flex: 1, justifyContent: 'center' }}>{hero ?? note}</View>
                          <View onLayout={(e) => setSideW(Math.ceil(e.nativeEvent.layout.width))} style={{ alignItems: 'flex-end', justifyContent: 'flex-end', rowGap: working ? 0 : 6, maxWidth: '62%' }}>
                            {form}
                            {other}
                            {working || pinSteps ? null : stepsLink}
                          </View>
                        </View>
                      )}
                    </Shake>
                  </View>
                  {/* under the answer, so that it is the working and never the answer that waits below the fold */}
                  {working ? <WorkingLines steps={working} max={fractional ? 2 : 3} /> : null}
                  {working && !helped ? <View style={{ alignSelf: 'flex-end' }}>{stepsLink}</View> : null}
                </ScrollView>
                {/* says there is more below */}
                {overflows ? (
                  <View pointerEvents="none" testID="answer-scroll-cue" style={{ position: 'absolute', bottom: 0, end: -11, borderWidth: 1, borderColor: th.border, backgroundColor: th.surface }}>
                    <Icon name="chev-down" size={9} />
                  </View>
                ) : null}
              </View>
              {foot}
            </ResultCard>
          </View>
          {/* the keys keep their left-to-right layout in every language, as every phone keypad does */}
          <View style={{ height: geometry.hit, flexDirection: 'row', columnGap: GAP, marginTop: 8, direction: 'ltr' }}>
            {FN_KEYS.map((k) => renderKey(k, true))}
          </View>
          <View style={{ flex: 1, marginTop: GAP + 2, rowGap: GAP, direction: 'ltr' }}>
            {rows.map((r, i) => (
              <View key={i} style={{ flex: 1, flexDirection: 'row', columnGap: GAP }}>
                {r.map((k) => renderKey(k))}
              </View>
            ))}
          </View>
        </View>
      </SafeAreaView>
      {held && items.length ? (
        <HoldMenu
          held={held.card}
          page={held.page}
          rtl={isRtl(lang)}
          onClose={closeMenu}
          items={items.map((i) => ({ ...i, onPress: () => { closeMenu(); i.onPress(); } }))}
        />
      ) : null}
      {actions.sheet}
      {res.ok ? <ThisNumberSheet visible={pictureOpen} onClose={() => setPictureOpen(false)} value={res.value} view={view} mixed={mixed} syntax={syntax} sum={written} /> : null}
      <StepsSheet visible={stepsOpen} onClose={() => setStepsOpen(false)} steps={steps} answer={committed ? expr : shown?.plain ?? ''} mode={mode} />
      <WhySheet card={why} onClose={() => setWhy(null)} onTry={loadExample} />
      <HistorySheet visible={historyOpen} onClose={() => setHistoryOpen(false)} entries={history} onUse={useEntry} onRemove={removeHistory} onClear={clearHistory} />
    </View>
  );
}

export default withTool('calculator', Calculator);
