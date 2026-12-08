import React, { useState } from 'react';
import { Pressable, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { geometry, motion } from '../design/tokens';
import { useTheme } from './theme';
import { OnFill, Text } from './Text';

interface Props {
  label: string;
  onPress: () => void;
  kind?: 'num' | 'op' | 'primary' | 'ghost';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  digits?: boolean;
  /** A word under the symbol ("times" under ×). Only adds to the key: its size, place and action stay the same. */
  sub?: string;
  onLongPress?: () => void;
  /** For keys whose symbol needs another face (the logic symbols). */
  labelStyle?: StyleProp<TextStyle>;
}

/** A keycap: presses into its own hard shadow with a light haptic. */
export function Key({ label, onPress, kind = 'num', accessibilityLabel, style, digits, sub, onLongPress, labelStyle }: Props) {
  const { t, fill, accent } = useTheme();
  const [down, setDown] = useState(false);
  const sh = geometry.shadow.key;
  const bg = kind === 'primary' ? accent : kind === 'op' ? fill : kind === 'ghost' ? t.bg : t.surface;
  const fg = kind === 'primary' ? 'onAccent' : 'ink';
  const dy = down ? motion.press.translate : 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPressIn={() => {
        setDown(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }}
      onPressOut={() => setDown(false)}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[{ minHeight: geometry.hit, flex: 1, margin: 4 }, style]}
    >
      <View style={{ flex: 1, marginRight: sh, marginBottom: sh }}>
        <View style={{ position: 'absolute', left: sh, top: sh, right: -sh, bottom: -sh, backgroundColor: t.shadow }} />
        <View
          style={{
            flex: 1,
            backgroundColor: bg,
            borderWidth: geometry.border,
            borderColor: t.border,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ translateX: dy }, { translateY: dy }],
          }}
        >
          {/* operator keys sit on a pastel fill: keep the dark ink there in the Night theme too */}
          <OnFill.Provider value={kind === 'op'}>
            <Text variant="key" tone={fg as 'ink' | 'onAccent'} style={[digits ? { fontFamily: 'CourierPrime_700Bold' } : undefined, labelStyle]}>
              {label}
            </Text>
            {sub ? <Text variant="micro" tone={fg as 'ink' | 'onAccent'} numberOfLines={1} style={{ marginTop: -2 }}>{sub}</Text> : null}
          </OnFill.Provider>
        </View>
      </View>
    </Pressable>
  );
}
