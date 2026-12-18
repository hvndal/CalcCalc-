import React, { useEffect, useRef, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { geometry, motion } from '../design/tokens';
import { Enter, useMotionMode } from './Motion';
import { OnFill, Text } from './Text';
import { useTheme } from './theme';
import { coinCount, coinDelayMs, coinOverflow, printDelayMs, zigzagLine, zigzagPath } from './receiptPlan';

const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;

/**
 * The value, once it has stopped changing for `ms`. While someone types it holds the last settled value, so a result
 * can land after the input pauses instead of on every keystroke. The first value is returned at once.
 */
export function useSettled<T>(value: T, ms = 450): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (Object.is(settled, value)) return;
    const h = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, ms]);
  return settled;
}

export interface ReceiptLine {
  /** What the line is ("tip"). Study shows it above the sum; calm sentences have none. */
  name?: string;
  /** The sum or the sentence. */
  text: string;
  strong?: boolean;
}

const TOOTH = 10;
const DEPTH = 6;

/** The perforated bottom edge: a zigzag in the paper colour with an ink line along its teeth. */
function Perforation({ width }: { width: number }) {
  const { t } = useTheme();
  const z = zigzagPath(width, TOOTH, DEPTH);
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" style={{ height: DEPTH + 2 }}>
      <Svg width={width} height={DEPTH + 2} viewBox={`0 0 ${width} ${DEPTH + 2}`}>
        <Path d={z.d} fill={t.surface} />
        <Path d={zigzagLine(width, TOOTH, DEPTH)} fill="none" stroke={t.border} strokeWidth={geometry.border} strokeLinejoin="miter" />
      </Svg>
    </View>
  );
}

/**
 * The working, printed like a till receipt: paper with ink sides, one line at a time (the enter token: 45 ms apart,
 * rising 10 pt), and a perforated edge at the bottom. The lines print when the receipt appears (mounts); change
 * `printKey` to print it again. With Reduce Motion, calm or in a screenshot build every line is simply there.
 */
export function Receipt({ title, lines, printKey, style }: { title?: string; lines: readonly ReceiptLine[]; printKey?: string | number; style?: StyleProp<ViewStyle> }) {
  const { t } = useTheme();
  const [width, setWidth] = useState(280);
  return (
    <View style={[{ marginBottom: 10 }, style]} onLayout={(e) => setWidth(Math.max(40, Math.round(e.nativeEvent.layout.width)))}>
      <View
        style={{
          backgroundColor: t.surface,
          borderWidth: geometry.border,
          borderBottomWidth: 0,
          borderColor: t.border,
          paddingHorizontal: 14,
          paddingTop: 12,
          paddingBottom: 6,
        }}
      >
        <OnFill.Provider value={false}>
          {title ? <Text variant="micro" tone="soft" style={{ marginBottom: 6 }}>{title}</Text> : null}
          <View key={printKey ?? 'receipt'}>
            {lines.map((l, i) => (
              <Enter key={i} index={i}>
                <View style={{ marginBottom: 6 }}>
                  {l.name ? <Text variant="micro" tone="soft">{l.name}</Text> : null}
                  <Text variant={l.strong ? 'bodyBold' : l.name ? 'bodyBold' : 'body'} style={l.name ? DIG : undefined}>{l.text}</Text>
                </View>
              </Enter>
            ))}
          </View>
        </OnFill.Provider>
      </View>
      <Perforation width={width} />
    </View>
  );
}

const COIN = 22;
const TILE_W = 38;
const TILE_H = 40;
const LIP_TOP = 24;
const DROP = 30;

function Coin({ index, stagger, still }: { index: number; stagger: boolean; still: boolean }) {
  const { t, accent } = useTheme();
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) { v.set(1); return; }
    v.set(0);
    // the tell spring (tier 3): it drops in and settles with a little give
    v.set(withDelay(stagger ? coinDelayMs(index) : 0, withSpring(1, { mass: motion.tell.mass, stiffness: motion.tell.stiffness, damping: motion.tell.damping })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: -DROP * (1 - v.get()) }], opacity: Math.min(1, Math.max(0, v.get() * 4)) }));
  return (
    <View style={{ width: TILE_W, height: TILE_H, overflow: 'hidden', marginEnd: 4, marginBottom: 4 }}>
      <Animated.View
        style={[{
          position: 'absolute', top: 6, left: (TILE_W - COIN) / 2, width: COIN, height: COIN, borderRadius: COIN / 2,
          backgroundColor: accent, borderWidth: geometry.borderThin, borderColor: t.border, alignItems: 'center',
        }, a]}
      >
        <Text variant="micro" tone="onAccent" style={[DIG, { lineHeight: 14 }]}>{index + 1}</Text>
      </Animated.View>
      {/* the slot's lip sits in front of the coin, so the coin ends half inside it */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: LIP_TOP, bottom: 0, backgroundColor: t.surface, borderTopWidth: geometry.border, borderColor: t.border }} />
    </View>
  );
}

/**
 * One coin per person, each dropping into its own slot, 45 ms apart. Coins added later (one more person) drop on their
 * own; a touch on the coins puts them all in place at once. At most 8 coins are drawn, with a count for the rest.
 */
export function CoinSlot({ people }: { people: number }) {
  const { t } = useTranslation();
  const mode = useMotionMode();
  const n = coinCount(people);
  const over = coinOverflow(people);
  // coins on screen at first show drop one after another; a coin added later (one more person) drops on its own
  const [initial] = useState(n);
  // a touch settles the coins as they are; another coin added afterwards drops again
  const [tappedAt, setTappedAt] = useState<number | null>(null);
  const still = mode !== 'full' || tappedAt === n;
  if (n === 0) return null;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${t('money.people')} ${Math.floor(people)}`}
      onTouchStart={() => setTappedAt(n)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 8 }}
    >
      {Array.from({ length: n }, (_, i) => <Coin key={i} index={i} stagger={i < initial} still={still} />)}
      {over > 0 ? <Text variant="small" tone="soft" style={{ marginBottom: 8 }}>+{over}</Text> : null}
    </View>
  );
}

/**
 * A result cell that ripples in: it dips and springs back after the cells before it (`index` 45 ms apart), so a grid
 * of cells can ripple from its corner when `rippleKey` changes. Not on first paint. Motion off: it is just there.
 */
export function Ripple({ rippleKey, index = 0, skipTick, style, children }: { rippleKey: unknown; index?: number; /** Change this (for example on a touch) to finish the ripple at once. */ skipTick?: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const mode = useMotionMode();
  const v = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (mode !== 'full') { v.set(1); return; }
    v.set(0);
    v.set(withDelay(printDelayMs(index), withSpring(1, { mass: motion.tell.mass, stiffness: motion.tell.stiffness, damping: motion.tell.damping })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rippleKey]);
  const skipped = useRef(skipTick);
  useEffect(() => {
    if (skipped.current === skipTick) return;
    skipped.current = skipTick;
    cancelAnimation(v);
    v.set(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipTick]);
  const a = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, v.get()));
    return { opacity: 0.3 + 0.7 * p, transform: [{ translateY: 8 * (1 - v.get()) }] };
  });
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}
