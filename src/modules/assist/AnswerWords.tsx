import React from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../ui/Text';
import type { HelpNumber } from './helpNumber';
import { numberWords } from './numberWords';

/** The answer in words, under it. Renders nothing for a language or a number it cannot spell correctly. */
export function AnswerWords({ number, style }: { number: HelpNumber | null; style?: StyleProp<TextStyle> }) {
  const { i18n } = useTranslation();
  const words = number ? numberWords(number, i18n.language) : null;
  return words ? <Text variant="small" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.3} style={[{ fontFamily: 'CourierPrime_700Bold' }, style]}>{words}</Text> : null;
}
