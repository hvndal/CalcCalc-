import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { geometry } from '../design/tokens';
import { useTheme } from './theme';
import { OnFill } from './Text';

interface Props extends ViewProps {
  fill?: string;
  shadow?: number;
}

/** Flat fill, 2pt ink border, hard offset shadow — the CalcCalc card. */
export function Card({ fill, shadow = geometry.shadow.card, style, children, ...rest }: Props) {
  const { t } = useTheme();
  // Margins belong on the outer wrapper so the shadow layer moves with the card.
  const flat = StyleSheet.flatten(style) ?? {};
  const outer: Record<string, unknown> = { marginRight: shadow, marginBottom: shadow };
  const inner: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat)) (k.startsWith('margin') ? outer : inner)[k] = v;
  if (typeof flat.marginRight === 'number') outer.marginRight = flat.marginRight + shadow;
  if (typeof flat.marginBottom === 'number') outer.marginBottom = flat.marginBottom + shadow;
  return (
    <View style={outer}>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: shadow, top: shadow, right: -shadow, bottom: -shadow, backgroundColor: t.shadow }}
      />
      <View
        {...rest}
        style={[{ backgroundColor: fill ?? t.surface, borderWidth: geometry.border, borderColor: t.border }, inner]}
      >
        <OnFill.Provider value={fill !== undefined}>{children}</OnFill.Provider>
      </View>
    </View>
  );
}
