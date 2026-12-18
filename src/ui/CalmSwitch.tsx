import React, { useEffect, useState } from 'react';
import { I18nManager, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { geometry, motion, palette } from '../design/tokens';
import { TouchGlass } from './Glass';
import { slideX } from './glassPlan';
import { useMotionMode } from './Motion';
import { Card } from './Card';
import { Press } from './Press';
import { OnFill, Text } from './Text';
import { useTheme } from './theme';

const INSET = 3;
/** The small box (onboarding) and the full-width card (Home, Figma "Calm switch card": 54 x 32 switch). */
const DIMS = {
  box: { trackW: 46, trackH: 26, knob: 16 },
  card: { trackW: 54, trackH: 32, knob: 20 },
} as const;
/** how far the knob travels inside the track's border */
const travelOf = (d: { trackW: number; knob: number }) => d.trackW - 2 * geometry.border - d.knob - 2 * INSET;

interface Props {
  on: boolean;
  onChange: (next: boolean) => void;
  /** What the switch does, read by screen readers after its name. */
  hint?: string;
  /** 'box' (default): the small labelled switch. 'card': a full-width card, title and a line saying what it does, switch at the end. */
  variant?: 'box' | 'card';
  style?: StyleProp<ViewStyle>;
}

/**
 * The one calm switch, used on Home and in onboarding (it was two different controls). The knob slides with one settle
 * spring (tier 2); with Reduce Motion, calm mode or a screenshot build it jumps. While touched, a glass layer shows
 * under the track where glass can be drawn (see Glass.tsx); otherwise the press state is the only feedback.
 */
export function CalmSwitch({ on, onChange, hint, variant = 'box', style }: Props) {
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
  const card = variant === 'card';
  const d = DIMS[variant];
  const travel = travelOf(d);
  const onFill = card ? palette.blue : palette.ink;
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: slideX(Math.min(1, Math.max(0, pos.get())), travel, rtl) }],
    backgroundColor: interpolateColor(pos.get(), [0, 1], [th.ink, palette.paper]),
  }));
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(pos.get(), [0, 1], ['rgba(0,0,0,0)', onFill]) }));
  const switchTrack = (
    <View style={{ width: d.trackW, height: d.trackH, marginTop: card ? 0 : 3, justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: d.trackH / 2, borderWidth: geometry.border, borderColor: card || on ? palette.ink : th.border }, track]} />
      <TouchGlass touched={touched} radius={d.trackH / 2} />
      <Animated.View style={[{ position: 'absolute', start: INSET + geometry.border, width: d.knob, height: d.knob, borderRadius: d.knob / 2, borderWidth: 0 }, knob]} />
    </View>
  );
  if (card) {
    return (
      <Press
        sink
        kind="select"
        onPress={() => onChange(!on)}
        onPressIn={() => setTouched(true)}
        onPressOut={() => setTouched(false)}
        accessibilityRole="switch"
        accessibilityState={{ checked: on }}
        accessibilityLabel={t('home.calmTitle')}
        accessibilityHint={hint ?? t('home.calmHint')}
        style={[{ minHeight: geometry.hit }, style]}
      >
        <Card style={{ flexDirection: 'row', alignItems: 'center', minHeight: 66, paddingVertical: 12, paddingStart: 18, paddingEnd: 18 }}>
          <View style={{ flex: 1, marginEnd: 12 }}>
            <Text variant="h3">{t('home.calmTitle')}</Text>
            <Text variant="small" tone="soft">{t(on ? 'home.calmOn' : 'home.calmOff')}</Text>
          </View>
          {switchTrack}
        </Card>
      </Press>
    );
  }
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
        {switchTrack}
      </OnFill.Provider>
    </Press>
  );
}
