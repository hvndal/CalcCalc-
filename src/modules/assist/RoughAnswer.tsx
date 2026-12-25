import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NumberSyntax } from '../../engine/numberSyntax';
import { toApprox, type Value } from '../../engine/value';
import { Text } from '../../ui/Text';
import { ballparkText } from './ballparkText';
import { NumberLineView, writeEnd } from './NumberLineView';
import { whereItSits } from './thisNumber';

/**
 * "about 2,000" and a small number line showing where the answer sits. "about" is left out when rounding would add
 * nothing (small or already round numbers); the whole row is left out when a line would be unreadable.
 */
export function RoughAnswer({ value, syntax, style, maxWidth }: { value: Value; syntax: NumberSyntax; style?: StyleProp<ViewStyle>; maxWidth?: number }) {
  const { t } = useTranslation();
  const rough = ballparkText(value, syntax);
  const sits = whereItSits(toApprox(value));
  if (!rough && !sits) return null;
  // a line whose ends would be cut off is left to the "this number" sheet; "about" says the size on its own
  const lineW = sits ? (writeEnd(sits.line.min, syntax).length + writeEnd(sits.line.max, syntax).length) * 6.6 + 54 : 0;
  const showLine = !!sits && (!rough || maxWidth === undefined || t('assist.about', { n: rough }).length * 7.8 + 8 + lineW <= maxWidth);
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, minHeight: 30 }, style]}>
      {rough ? <Text variant="small" style={{ fontFamily: 'CourierPrime_700Bold' }}>{t('assist.about', { n: rough })}</Text> : null}
      {sits && showLine ? <NumberLineView line={sits.line} syntax={syntax} width={44} /> : null}
    </View>
  );
}
