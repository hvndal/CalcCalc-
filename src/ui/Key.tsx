import React, { useEffect } from 'react';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Pressable, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { geometry, motion, palette } from '../design/tokens';
import type { IconName } from '../design/illustrations/icons';
import { Icon } from './Icon';
import type { Feel } from '../feel/feel';
import { useTheme } from './theme';
import { usePressMotion, useSinkStyle } from './Press';
import { useQuiet } from './Motion';
import { OnFill, Text } from './Text';
import { GradientFill, topBand } from './Gradient';
import { KEY_HIGHLIGHT_HEIGHT, equals, keyHighlight, opKey } from './gradientPlan';

interface Props {
  label: string;
  onPress: () => void;
  /** `danger`: the coral clear key (AC). Ink on coral in Paper, light ink on the deep red in Night. */
  kind?: 'num' | 'op' | 'primary' | 'ghost' | 'danger';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  digits?: boolean;
  /** A word under the symbol ("times" under ×). Only adds to the key: its size, place and action stay the same. */
  sub?: string;
  /** The size of that word, set smaller for a long one. */
  subSize?: number;
  /** An interface icon drawn in place of the label (delete). `label` still names the key. */
  icon?: IconName;
  /** A short key (44 pt): a smaller symbol, so that a word still fits under it. */
  compact?: boolean;
  /** What a screen reader adds after the name. */
  accessibilityHint?: string;
  onLongPress?: () => void;
  /** For keys whose symbol needs another face (the logic symbols). */
  labelStyle?: StyleProp<TextStyle>;
  /** A key that must not fire (for example while a purchase is in flight). It dims and ignores taps. */
  disabled?: boolean;
  /**
   * The key's own touch-down haptic and click. On by default. Turn it off when the screen answers the touch with its
   * own single haptic (the calculator's "=" fires one success or error buzz instead of a tap plus a second one).
   */
  feelOnDown?: boolean;
  /** Overrides what touch-down feels like (default: 'equals' for the primary key, 'key' otherwise). */
  feelKind?: Feel;
  /**
   * The primary key invites a press: a soft band of light sweeps across it every few seconds, in four-frame steps like
   * the rest of the app's motion. Only while there is something to press it for; never under Reduce Motion or calm.
   */
  invite?: boolean;
}

/** The sweep of light across the = key. Decorative: touch-through and hidden from screen readers. */
function Shine({ width }: { width: number }) {
  const quiet = useQuiet();
  const v = useSharedValue(0);
  useEffect(() => {
    if (quiet !== 'full' || width <= 0) { v.set(0); return; }
    v.set(withRepeat(withSequence(
      withDelay(2200, withTiming(1, { duration: 700, easing: Easing.steps(7) })),
      withTiming(0, { duration: 1 }),
    ), -1));
    return () => cancelAnimation(v);
  }, [quiet, width, v]);
  const a = useAnimatedStyle(() => ({ opacity: v.get() > 0 ? 0.42 : 0, transform: [{ translateX: -30 + v.get() * (width + 60) }, { rotate: '18deg' }] }));
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ position: 'absolute', top: -24, bottom: -24, width: 22, backgroundColor: '#FFFFFF' }, a]}
    />
  );
}

/**
 * A keycap: presses into its own hard shadow with a light haptic. Tier 1 motion: the offset closes 3 pt to 0 in 50 ms
 * and opens again in 50 ms. No spring, no bounce, no scale, on every kind of key.
 */
export function Key({ label, onPress, kind = 'num', accessibilityLabel, style, digits, sub, onLongPress, labelStyle, disabled, feelOnDown = true, feelKind, invite, icon, compact, accessibilityHint, subSize }: Props) {
  const [w, setW] = React.useState(0);
  const { t, fill, accent, themeId, colorwayId } = useTheme();
  const sh = geometry.shadow.key;
  const bg = kind === 'primary' ? accent : kind === 'op' ? fill : kind === 'danger' ? t.danger : kind === 'ghost' ? t.bg : t.surface;
  const fg = kind === 'primary' ? 'onAccent' : 'ink';
  // the blue key asks for the answer, so it lands harder than the rest
  // soft light: operator keys are the fill lifted a little, the = key a single-hue blue, digits flat paper; all but the ghost keys get the 4 pt highlight band
  const face = kind === 'primary' ? equals(colorwayId, themeId) : kind === 'op' ? opKey(fill) : null;
  const m = usePressMotion(feelKind ?? (kind === 'primary' ? 'equals' : 'key'), feelOnDown, 1);
  const sink = useSinkStyle(m.v, motion.tier1.translate);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      accessibilityHint={accessibilityHint}
      disabled={disabled}
      onPressIn={m.onPressIn}
      onPressOut={m.onPressOut}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[{ minHeight: geometry.hit, flex: 1, margin: 4 }, style]}
    >
      <View style={{ flex: 1, marginRight: sh, marginBottom: sh, opacity: disabled ? 0.5 : 1 }}>
        <View style={{ position: 'absolute', left: sh, top: sh, right: -sh, bottom: -sh, backgroundColor: t.shadow }} />
        <Animated.View
          onLayout={invite ? (e) => setW(e.nativeEvent.layout.width) : undefined}
          style={[{
            flex: 1,
            overflow: invite ? 'hidden' : undefined,
            backgroundColor: bg,
            borderWidth: geometry.border,
            borderColor: t.border,
            alignItems: 'center',
            justifyContent: 'center',
          }, sink]}
        >
          {face ? <GradientFill spec={face} /> : null}
          {kind !== 'ghost' ? <GradientFill spec={keyHighlight(themeId)} style={topBand(KEY_HIGHLIGHT_HEIGHT)} /> : null}
          {invite && kind === 'primary' ? <Shine width={w} /> : null}
          {/* operator keys sit on a pastel fill: keep the dark ink there in the Night theme too */}
          <OnFill.Provider value={kind === 'op'}>
            {icon ? (
              <Icon name={icon} size={compact ? 20 : 24} color={kind === 'op' ? palette.ink : t.ink} />
            ) : (
              <Text variant="key" maxFontSizeMultiplier={1.15} tone={fg as 'ink' | 'onAccent'} style={[digits ? { fontFamily: 'CourierPrime_700Bold' } : undefined, compact ? { fontSize: 18, lineHeight: sub ? 20 : 24 } : undefined, labelStyle]}>
                {label}
              </Text>
            )}
            {sub ? <Text variant="micro" maxFontSizeMultiplier={1.15} tone={fg as 'ink' | 'onAccent'} numberOfLines={compact ? 1 : 2} style={[{ marginTop: -2 }, compact ? { fontSize: 11, lineHeight: 14 } : undefined, subSize ? { fontSize: subSize, lineHeight: subSize + 3 } : undefined]}>{sub}</Text> : null}
          </OnFill.Provider>
        </Animated.View>
      </View>
    </Pressable>
  );
}
