import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { palette } from '../design/tokens';
import { Text } from '../ui/Text';
import { halftoneDots } from './onboardingPlan';

/**
 * The drawings behind the onboarding slides. Static and decorative: hidden from screen readers (the headline and the
 * body say everything), never animated, so Reduce Motion and calm change nothing here.
 */
export const BLOB = 250;

/** The riso halftone disc, in the signature blue. */
export function Halftone({ size = BLOB }: { size?: number }) {
  const dots = useMemo(() => halftoneDots(size / 2, 9), [size]);
  const c = size / 2;
  return (
    <Svg width={size} height={size} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {dots.map((d, i) => <Circle key={i} cx={c + d.x} cy={c + d.y} r={d.r} fill={palette.blue} opacity={0.85} />)}
    </Svg>
  );
}

/** The tilted result card on the first slide: 3/4 + 1/8 = 7/8, exact, with the decimal under it and the = key pressed against it. */
export function ResultArt() {
  return (
    <View style={{ width: 310, height: 240, justifyContent: 'center', alignItems: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ position: 'absolute' }}><Halftone /></View>
      <View style={{ transform: [{ rotate: '-3deg' }], width: 300, height: 190 }}>
        <View style={{ position: 'absolute', left: 6, top: 6, right: -6, bottom: -6, backgroundColor: palette.ink }} />
        <View style={{ flex: 1, backgroundColor: palette.paperLift, borderWidth: 2, borderColor: palette.ink, padding: 16 }}>
          <Text variant="small" style={{ color: palette.inkSoft }}>3/4 + 1/8</Text>
          <Text variant="hero" style={{ color: palette.blueInk, marginTop: 6 }}>7/8</Text>
          <Text variant="small" style={{ color: palette.inkSoft, marginTop: 4 }}>= 0.875</Text>
        </View>
        <View style={{ position: 'absolute', right: 10, bottom: 16, width: 72, height: 64 }}>
          <View style={{ position: 'absolute', left: 3, top: 3, right: -3, bottom: -3, backgroundColor: palette.ink }} />
          <View style={{ flex: 1, backgroundColor: palette.blue, borderWidth: 2, borderColor: palette.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="key" style={{ color: palette.paper }}>=</Text>
          </View>
        </View>
      </View>
    </View>
  );
}
