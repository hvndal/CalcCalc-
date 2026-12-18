import React, { useEffect, useState } from 'react';
import { I18nManager, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { geometry, motion, palette } from '../design/tokens';
import { TouchGlass } from './Glass';
import { slideX } from './glassPlan';
import { useMotionMode } from './Motion';
import { Press } from './Press';
import { OnFill, Text } from './Text';
import { useTheme } from './theme';

const TRACK_W = 46;
const TRACK_H = 26;
const KNOB = 16;
const INSET = 3;
/** how far the knob travels inside the track's border */
const TRAVEL = TRACK_W - 2 * geometry.border - KNOB - 2 * INSET;

interface Props {
  on: boolean;
  onChange: (next: boolean) => void;
  /** What the switch does, read by screen readers after its name. */
  hint?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * The one calm switch, used on Home and in onboarding (it was two different controls). The knob slides with one settle
 * spring (tier 2); with Reduce Motion, calm mode or a screenshot build it jumps. While touched, a glass layer shows
 * under the track where glass can be drawn (see Glass.tsx); otherwise the press state is the only feedback.
 */
export function CalmSwitch({ on, onChange, hint, style }: Props) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const mode = useMotionMode();
  const [touched, setTouched] = useState(false);
  const pos = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    const to = on ? 1 : 0;
    pos.set(mode === 'full' ? withSpring(to, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping }) : to);
  }, [on, mode, pos]);
  const rtl = I18nManager.isRTL;
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: slideX(Math.min(1, Math.max(0, pos.get())), TRAVEL, rtl) }],
    backgroundColor: interpolateColor(pos.get(), [0, 1], [th.ink, palette.paper]),
  }));
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(pos.get(), [0, 1], ['rgba(0,0,0,0)', palette.ink]) }));
  return (
    <Press
      kind="select"
      onPress={() => onChange(!on)}
      onPressIn={() => setTouched(true)}
      onPressOut={() => setTouched(false)}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={t('home.calm')}
      accessibilityHint={hint ?? t('home.calmHint')}
      style={[{ minWidth: 76, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderWidth: geometry.border, borderColor: th.border, borderRadius: 14, backgroundColor: on ? palette.mint : th.surface, paddingHorizontal: 8 }, style]}
    >
      <OnFill.Provider value={on}>
        <Text variant="micro" tone={on ? 'ink' : 'soft'}>{t('home.calm')}</Text>
        <View style={{ width: TRACK_W, height: TRACK_H, marginTop: 3, justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: TRACK_H / 2, borderWidth: geometry.border, borderColor: on ? palette.ink : th.border }, track]} />
          <TouchGlass touched={touched} radius={TRACK_H / 2} />
          <Animated.View style={[{ position: 'absolute', start: INSET + geometry.border, width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 0 }, knob]} />
        </View>
      </OnFill.Provider>
    </Press>
  );
}
