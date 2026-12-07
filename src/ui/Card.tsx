import React from 'react';
import { View, type ViewProps } from 'react-native';
import { geometry } from '../design/tokens';
import { useTheme } from './theme';

interface Props extends ViewProps {
  fill?: string;
  shadow?: number;
}

/** Flat fill, 2pt ink border, hard offset shadow — the CalcCalc card. */
export function Card({ fill, shadow = geometry.shadow.card, style, children, ...rest }: Props) {
  const { t } = useTheme();
  return (
    <View style={{ marginRight: shadow, marginBottom: shadow }}>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: shadow, top: shadow, right: -shadow, bottom: -shadow, backgroundColor: t.shadow }}
      />
      <View
        {...rest}
        style={[{ backgroundColor: fill ?? t.surface, borderWidth: geometry.border, borderColor: t.border }, style]}
      >
        {children}
      </View>
    </View>
  );
}
