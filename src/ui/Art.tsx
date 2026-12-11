import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { geometry, palette } from '../design/tokens';
import { tileArt } from '../design/illustrations/tiles';

/** A tile drawing at the given size. Decorative: hidden from screen readers (the label says it). */
export function Art({ kind, size = 56 }: { kind: string; size?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size * 1.1, height: size }}>
      <SvgXml xml={tileArt(kind)} width={size * 1.1} height={size} />
    </View>
  );
}

/** The same drawing on a small pastel square with an ink border, for rows on a plain surface. */
export function ArtChip({ kind, fill = palette.cream, size = 44 }: { kind: string; fill?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, backgroundColor: fill, borderWidth: geometry.border, borderColor: palette.ink, alignItems: 'center', justifyContent: 'center' }}>
      <Art kind={kind} size={size * 0.7} />
    </View>
  );
}
