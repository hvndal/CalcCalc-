import React, { useId, useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { background, toLinearProps, type ColorwayId, type LinearSpec } from './gradientPlan';
import { useTheme } from './theme';

/**
 * A linear gradient that fills its parent (absolute), draws under everything that comes after it, ignores touches and
 * is hidden from screen readers. Static: it never animates, under Reduce Motion, Reduce Transparency or in a screenshot
 * build (a gradient here is opaque paint, not a blur or a translucent layer, so those settings change nothing).
 * `fallback` is the solid colour painted first, so a frame without the gradient is still a readable surface.
 */
export function GradientFill({ spec, style, fallback }: { spec: LinearSpec; style?: StyleProp<ViewStyle>; fallback?: string }) {
  const p = useMemo(() => toLinearProps(spec), [spec]);
  return (
    <LinearGradient
      colors={p.colors}
      locations={p.locations}
      start={p.start}
      end={p.end}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, fallback ? { backgroundColor: fallback } : null, style]}
    />
  );
}

/** Style that pins a gradient to the top (or bottom) edge at a fixed height instead of filling its parent. `auto` (not undefined) so it overrides the absolute fill. */
export const topBand = (height: number | `${number}%`): ViewStyle => ({ bottom: 'auto', height });
export const bottomBand = (height: number | `${number}%`): ViewStyle => ({ top: 'auto', height });

/**
 * The page: warm paper with diffused light (a soft white glow from the top, a gentle oat vignette toward the bottom, one
 * whisper of the colourway's fill in the top-right corner). Put it first in a screen's root view; it sits behind
 * everything, is static, and is never read out. The glow and vignette are linear gradients with four stops each; the
 * whisper is one react-native-svg radial gradient. `colorway` overrides the saved one (the paywall previews another).
 */
export function ScreenBackground({ colorway }: { colorway?: ColorwayId }) {
  const { themeId, colorwayId } = useTheme();
  const spec = useMemo(() => background(colorway ?? colorwayId, themeId), [colorway, colorwayId, themeId]);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const w = spec.whisper;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { backgroundColor: spec.base }]}>
      <Svg width="100%" height="100%" viewBox="0 0 1 1" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`${uid}w`} cx={w.cx} cy={w.cy} r={w.r} fx={w.cx} fy={w.cy} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={w.hex} stopOpacity={w.alpha} />
            <Stop offset="0.35" stopColor={w.hex} stopOpacity={w.alpha * 0.62} />
            <Stop offset="0.7" stopColor={w.hex} stopOpacity={w.alpha * 0.22} />
            <Stop offset="1" stopColor={w.hex} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={1} height={1} fill={`url(#${uid}w)`} />
      </Svg>
      <GradientFill spec={spec.glow} style={topBand(`${spec.glowReach * 100}%`)} />
      <GradientFill spec={spec.vignette} style={bottomBand(`${spec.vignetteReach * 100}%`)} />
    </View>
  );
}
