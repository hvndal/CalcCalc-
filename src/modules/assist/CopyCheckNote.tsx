import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { geometry } from '../../design/tokens';
import { Press } from '../../ui/Press';
import { Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';

/**
 * "earlier: 1,234. same?" in a dashed box, from `copyCheck(...)`. It only asks: it never changes what was typed.
 * With `onPress` it is a 44 pt button (use it to put the note away); without, it is plain text.
 */
export function CopyCheckNote({ earlier, onPress, style }: { earlier: string; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const note = t('assist.copyNote', { n: earlier });
  const box = (
    <View style={{ minHeight: 30, paddingHorizontal: 8, paddingVertical: 4, justifyContent: 'center', borderWidth: geometry.border, borderStyle: 'dashed', borderColor: th.border }}>
      <Text variant="micro" style={{ fontFamily: 'CourierPrime_700Bold' }}>{note}</Text>
    </View>
  );
  if (!onPress) return <View style={[{ minHeight: geometry.hit, justifyContent: 'center', flexShrink: 1 }, style]}>{box}</View>;
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={note} style={[{ minHeight: geometry.hit, justifyContent: 'center', flexShrink: 1 }, style]}>
      {box}
    </Press>
  );
}
