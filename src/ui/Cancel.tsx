import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';
import type { Frac } from '../engine/school';
import {
  AUTO_START_MS, BEAT_MS, PANEL_COUNT, beatView, cancelLayout, cancelPlan, clampBeat, joinList, lastBeat, panelView, penStroke,
  presentation, spokenParts, tileStates, type CancelLayout, type Pair, type Tile, type TileState, type TilesPlan,
} from '../features/cancel';
import { geometry, motion, palette } from '../design/tokens';
import { feel } from '../feel/feel';
import { useSettings } from '../state/settings';
import { FracStack } from './Fraction';
import { useMotionMode } from './Motion';
import { Pill } from './Pill';
import { Press } from './Press';
import { ResultLand } from './ResultLand';
import { OnFill, Text } from './Text';
import { useTheme } from './theme';

const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;
const AnimatedLine = Animated.createAnimatedComponent(Line);
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The pair line fades in, then the pen strokes (about 160 ms, brief 7.2), then the struck tiles dim to 30%. */
const LINE_MS = 110;
const STROKE_MS = 160;
const FADE_MS = 150;
const STRUCK_OPACITY = 0.3;

const frac = (f: Frac, size = 26) => <FracStack num={String(f.num)} den={String(f.den)} size={size} />;
const sym = (s: string) => <Text variant="h2" style={[DIG, { marginHorizontal: 6 }]}>{s}</Text>;

/**
 * Fraction cancelling you can see (docs/design/calcCalc-design-brief.md section 7.2). Give it the engine's simplify step
 * (from, gcd, to); it only draws that fact. gcd 1 says "already in lowest terms"; numbers too big for tiles say the gcd
 * as text. Otherwise: factor into tiles, pair, cross out, close up, land.
 */
export function Cancel({ from, gcd, to }: { from: Frac; gcd: bigint; to: Frac }) {
  const { t } = useTranslation();
  const plan = useMemo(() => cancelPlan({ from, gcd, to }), [from.num, from.den, gcd, to.num, to.den]); // eslint-disable-line react-hooks/exhaustive-deps
  if (plan.kind === 'lowest') {
    return <Text variant="body" style={{ marginTop: 6 }}>{t('cancel.lowest', { n: String(from.num), d: String(from.den) })}</Text>;
  }
  if (plan.kind === 'text') {
    const say = t('cancel.sayText', { a: String(from.num), b: String(from.den), c: String(to.num), d: String(to.den), gcd: String(gcd) });
    return (
      <View accessible accessibilityLabel={say} style={{ marginTop: 6 }}>
        <Text variant="small" tone="soft" importantForAccessibility="no">{t('cancel.big', { gcd: String(gcd) })}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 6 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {frac(from)}{sym('=')}{frac(to)}
        </View>
      </View>
    );
  }
  return <CancelTiles key={`${plan.from.num}/${plan.from.den}`} plan={plan} />;
}

function CancelTiles({ plan }: { plan: TilesPlan }) {
  const { t } = useTranslation();
  const mode = useMotionMode();
  const readingSteps = useSettings((s) => s.readingSteps);
  const pres = presentation(mode, readingSteps);
  const L = useMemo(() => cancelLayout(plan), [plan]);
  const last = lastBeat(plan);
  const pairsN = plan.pairs.length;

  const [beat, setBeat] = useState(pres === 'still' ? last : 0);
  const [panel, setPanel] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [skips, setSkips] = useState(0);
  const beatRef = useRef(beat);

  /** Moves to a beat. One selection haptic when a pair is made, never on the close. */
  const go = (next: number, haptic = true) => {
    const n = clampBeat(plan, next);
    if (haptic && n > beatRef.current && n <= pairsN) feel('select');
    beatRef.current = n;
    setBeat(n);
  };

  // Plays itself once, a moment after it appears (so typing in the boxes above does not keep restarting it).
  useEffect(() => {
    if (pres !== 'auto') return;
    const id = setTimeout(() => setPlaying(true), AUTO_START_MS);
    return () => clearTimeout(id);
  }, [pres]);
  useEffect(() => {
    if (!playing) return;
    if (beatRef.current >= last) { setPlaying(false); return; }
    const id = setTimeout(() => go(beatRef.current + 1), BEAT_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, beat]);

  const skip = () => { setPlaying(false); setSkips((s) => s + 1); beatRef.current = last; setBeat(last); };
  const replay = () => { setPlaying(false); setSkips((s) => s + 1); beatRef.current = 0; setBeat(0); setPlaying(true); };
  const onTap = () => {
    if (pres === 'step') { setPlaying(false); if (beatRef.current < last) go(beatRef.current + 1); }
    else if (pres === 'auto') { if (beatRef.current >= last) replay(); else skip(); }
  };
  const onHold = () => { if (beatRef.current >= last) replay(); else setPlaying(true); };

  const animate = pres === 'auto' || pres === 'step';
  const interactive = animate;
  const view = pres === 'panels' ? panelView(plan, panel) : beatView(plan, pres === 'still' ? last : beat);
  const states = tileStates(plan, view);
  const atEnd = view.closed;

  const sp = spokenParts(plan);
  const say = t('cancel.say', { a: sp.a, b: sp.b, c: sp.c, d: sp.d, list: joinList(sp.values, t('cancel.and')) });
  const caption =
    pres === 'panels' ? [t('cancel.cap.factor'), t('cancel.cap.pairAll'), t('cancel.cap.cut'), t('cancel.cap.close')][panel]
    : view.closed ? t('cancel.cap.close')
    : beat === 0 ? t('cancel.cap.factor')
    : t('cancel.cap.pair', { v: String(plan.pairs[Math.min(beat, pairsN) - 1].value) });

  const figure = (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10 }}>
      {plan.negative ? <Text variant="h2" style={[DIG, { marginRight: 8 }]}>−</Text> : null}
      <Figure plan={plan} L={L} states={states} closed={view.closed} animate={animate} />
    </View>
  );

  return (
    <View style={{ marginTop: 8 }}>
      {interactive ? (
        <Press
          kind="none"
          onPress={onTap}
          onLongPress={onHold}
          accessibilityRole="button"
          accessibilityLabel={say}
          accessibilityHint={t(pres === 'step' ? 'cancel.hint.step' : 'cancel.hint.auto')}
          style={{ minHeight: geometry.hit }}
        >
          {figure}
        </Press>
      ) : (
        <View accessible accessibilityRole="image" accessibilityLabel={say}>{figure}</View>
      )}

      <Text variant="small" tone="soft" style={{ textAlign: 'center', marginBottom: 6 }} accessibilityLiveRegion="polite">{caption}</Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 8 }}>
        {pres === 'panels' ? (
          <>
            <Pill label={t('cancel.back')} onPress={() => setPanel((p) => Math.max(p - 1, 0))} />
            <Text variant="small" tone="soft">{t('cancel.panelOf', { i: String(panel + 1), n: String(PANEL_COUNT) })}</Text>
            <Pill label={t('cancel.next')} onPress={() => setPanel((p) => Math.min(p + 1, PANEL_COUNT - 1))} />
          </>
        ) : null}
        {pres === 'step' && !atEnd ? <Pill label={beat === last - 1 ? t('cancel.closeUp') : t('cancel.nextPair')} onPress={() => { setPlaying(false); go(beat + 1, false); }} /> : null}
        {animate && !atEnd ? <Pill label={t('cancel.skip')} onPress={skip} /> : null}
        {animate && atEnd ? <Pill label={t('cancel.replay')} onPress={replay} /> : null}
      </View>

      {/* where the reduced fraction lands: a fixed box, so nothing around it jumps */}
      <ResultLand resultKey={view.closed} skipOn={skips} minHeight={72} style={{ alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {plan.negative ? sym('−') : null}
          <FracStack num={view.closed ? plan.to.num : plan.from.num} den={view.closed ? plan.to.den : plan.from.den} size={26} />
        </View>
      </ResultLand>
    </View>
  );
}

function Figure({ plan, L, states, closed, animate }: { plan: TilesPlan; L: CancelLayout; states: { num: TileState[]; den: TileState[] }; closed: boolean; animate: boolean }) {
  const { t: th } = useTheme();
  const slide = useSharedValue(closed ? 1 : 0);
  useEffect(() => {
    const to = closed ? 1 : 0;
    // tier 3, the tell spring: the live tiles travel together; with motion off they simply sit in the end positions
    slide.set(animate ? withSpring(to, { mass: motion.tell.mass, stiffness: motion.tell.stiffness, damping: motion.tell.damping }) : to);
  }, [closed, animate, slide]);

  const { barFrom, barTo, width } = L;
  const bar = useAnimatedStyle(() => {
    const w = barFrom + (barTo - barFrom) * slide.get();
    return { width: w, left: (width - w) / 2 };
  });
  const leftNum = plan.num.length - plan.pairs.length;
  const leftDen = plan.den.length - plan.pairs.length;

  return (
    <View style={{ width: L.width, height: L.height }}>
      {plan.num.map((tile, i) => (
        <TileView key={`n${i}`} tile={tile} size={L.size} top={L.rowTop} x0={L.num.x0[i]} x1={L.num.x1[i]} state={states.num[i]} closed={closed} slide={slide} animate={animate} />
      ))}
      {leftNum === 0 ? <OneTile size={L.size} top={L.rowTop} x={(L.width - L.size) / 2} slide={slide} /> : null}
      <Animated.View style={[{ position: 'absolute', top: L.barTop, height: geometry.border + 1, backgroundColor: th.ink }, bar]} />
      {plan.den.map((tile, i) => (
        <TileView key={`d${i}`} tile={tile} size={L.size} top={L.denTop} x0={L.den.x0[i]} x1={L.den.x1[i]} state={states.den[i]} closed={closed} slide={slide} animate={animate} />
      ))}
      {leftDen === 0 ? <OneTile size={L.size} top={L.denTop} x={(L.width - L.size) / 2} slide={slide} /> : null}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: L.width, height: L.height }}>
        <Svg width={L.width} height={L.height}>
          {plan.pairs.map((p, i) => (
            <PairMark key={i} pair={p} index={i} L={L} state={states.num[p.numIndex]} closed={closed} animate={animate} />
          ))}
        </Svg>
      </View>
    </View>
  );
}

/** The shape of a tile in a 40 unit box. Hard corners and an ink outline, like everything else here. */
function Shape({ shape, fill }: { shape: Tile['shape']; fill: string }) {
  const common = { fill, stroke: palette.ink, strokeWidth: 2.5, strokeLinejoin: 'miter' as const };
  switch (shape) {
    case 'circle': return <Circle cx={20} cy={20} r={17.5} {...common} />;
    case 'square': return <Rect x={3} y={3} width={34} height={34} {...common} />;
    case 'triangle': return <Polygon points="20,3 38,36 2,36" {...common} />;
    case 'diamond': return <Polygon points="20,1.5 38.5,20 20,38.5 1.5,20" {...common} />;
    case 'hexagon': return <Polygon points="11,3 29,3 38,20 29,37 11,37 2,20" {...common} />;
  }
}

function TileView({ tile, size, top, x0, x1, state, closed, slide, animate }: {
  tile: Tile; size: number; top: number; x0: number; x1: number; state: TileState; closed: boolean; slide: SharedValue<number>; animate: boolean;
}) {
  const struck = state === 'struck';
  const target = struck ? (closed ? 0 : STRUCK_OPACITY) : 1;
  const o = useSharedValue(target);
  useEffect(() => {
    // the tile dims once the pen has crossed it; with motion off it is simply dim
    o.set(animate ? withDelay(struck && !closed ? LINE_MS + STROKE_MS : 0, withTiming(target, { duration: FADE_MS, easing: Easing.out(Easing.quad) })) : target);
  }, [target, struck, closed, animate, o]);
  const a = useAnimatedStyle(() => ({ opacity: o.get(), transform: [{ translateX: x0 + (x1 - x0) * slide.get() }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top, width: size, height: size, alignItems: 'center', justifyContent: 'center' }, a]}>
      <Svg width={size} height={size} viewBox="0 0 40 40" style={{ position: 'absolute' }}>
        <Shape shape={tile.shape} fill={palette[tile.tone]} />
      </Svg>
      {/* digits stay upright and fixed-width; a triangle's label sits low, where the room is */}
      <Text variant="bodyBold" allowFontScaling={false} style={[DIG, { color: palette.ink, fontSize: size * 0.42, lineHeight: size * 0.5, marginTop: tile.shape === 'triangle' ? size * 0.16 : 0 }]}>{tile.value}</Text>
    </Animated.View>
  );
}

/** What stands in a row when every tile in it has been crossed out: the number 1. */
function OneTile({ size, top, x, slide }: { size: number; top: number; x: number; slide: SharedValue<number> }) {
  const a = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(slide.get(), 0), 1) }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top, width: size, height: size, alignItems: 'center', justifyContent: 'center', borderWidth: geometry.borderThin, borderColor: palette.ink, backgroundColor: palette.cream }, a]}>
      <OnFill.Provider value>
        <Text variant="bodyBold" allowFontScaling={false} style={[DIG, { fontSize: size * 0.42, lineHeight: size * 0.5 }]}>1</Text>
      </OnFill.Provider>
    </Animated.View>
  );
}

/** The line that joins a matching pair across the fraction bar, and the pen strokes that cross the pair out. */
function PairMark({ pair, index, L, state, closed, animate }: { pair: Pair; index: number; L: CancelLayout; state: TileState; closed: boolean; animate: boolean }) {
  const xn = L.num.x0[pair.numIndex] + L.size / 2;
  const xd = L.den.x0[pair.denIndex] + L.size / 2;
  const sn = useMemo(() => penStroke(xn, L.rowTop + L.size / 2, L.size, index * 11 + 1), [xn, L.rowTop, L.size, index]);
  const sd = useMemo(() => penStroke(xd, L.denTop + L.size / 2, L.size, index * 11 + 7), [xd, L.denTop, L.size, index]);

  const on = state !== 'live';
  const struck = state === 'struck';
  const lineO = useSharedValue(on ? 1 : 0);
  const pen = useSharedValue(struck ? 1 : 0);
  const gone = useSharedValue(closed ? 0 : 1);
  useEffect(() => {
    if (!animate) { lineO.set(on ? 1 : 0); pen.set(struck ? 1 : 0); return; }
    lineO.set(withTiming(on ? 1 : 0, { duration: LINE_MS }));
    pen.set(struck ? withDelay(LINE_MS, withTiming(1, { duration: STROKE_MS, easing: Easing.out(Easing.quad) })) : 0);
  }, [on, struck, animate, lineO, pen]);
  useEffect(() => {
    gone.set(animate ? withTiming(closed ? 0 : 1, { duration: FADE_MS }) : closed ? 0 : 1);
  }, [closed, animate, gone]);

  const lineProps = useAnimatedProps(() => ({ opacity: lineO.get() * gone.get() }));
  const nLen = sn.length;
  const dLen = sd.length;
  const nProps = useAnimatedProps(() => ({ strokeDashoffset: nLen * (1 - pen.get()), opacity: pen.get() > 0 ? gone.get() : 0 }));
  const dProps = useAnimatedProps(() => ({ strokeDashoffset: dLen * (1 - pen.get()), opacity: pen.get() > 0 ? gone.get() : 0 }));
  const pencil = { stroke: palette.coralInk, strokeWidth: 3.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

  return (
    <>
      <AnimatedLine x1={xn} y1={L.rowTop + L.size} x2={xd} y2={L.denTop} stroke={palette.ink} strokeWidth={2} strokeDasharray={[4, 3]} animatedProps={lineProps} />
      <AnimatedPath d={sn.d} strokeDasharray={[nLen, nLen]} animatedProps={nProps} {...pencil} />
      <AnimatedPath d={sd.d} strokeDasharray={[dLen, dLen]} animatedProps={dProps} {...pencil} />
    </>
  );
}
