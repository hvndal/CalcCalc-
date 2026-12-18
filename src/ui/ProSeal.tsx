import React from 'react';
import Svg, { Polygon, Rect } from 'react-native-svg';
import { palette } from '../design/tokens';
import { PIXEL_P, pixelRects, sealPoints } from './paywallPlan';

const RECTS = pixelRects(PIXEL_P, 1.6, 8.8, 8.2);
const POINTS = sealPoints(12, 11.5, 9.6, 12, 12);

/**
 * The Pro mark: a scalloped ink seal with a pixel "P". Drawn from rectangles and a polygon so every edge is hard.
 * It sits on pastel swatches, so it keeps the same ink in both themes. It is decoration: the swatch's own label says "pro".
 */
export function ProSeal({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Polygon points={POINTS} fill={palette.ink} />
      {RECTS.map((r, i) => <Rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={palette.paper} />)}
    </Svg>
  );
}
