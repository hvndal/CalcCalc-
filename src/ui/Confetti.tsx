import React, { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { motion, palette } from '../design/tokens';
import { celebrationPlan, CONFETTI_MS, makePieces, piecePose, type Piece } from './confettiPlan';
import { useMotionMode } from './Motion';

interface Props {
  /** Where the burst starts, as fractions of the screen. Default: just below the middle. */
  origin?: { x: number; y: number };
  /** The pieces take these in turn. Default: the brand pastels and the signature blue. */
  colors?: readonly string[];
}

const DEFAULT_COLORS = [palette.blue, palette.rose, palette.butter, palette.mint, palette.sky] as const;

function Bit({ piece, p, color, ox, oy }: { piece: Piece; p: SharedValue<number>; color: string; ox: number; oy: number }) {
  const a = useAnimatedStyle(() => {
    const q = piecePose(piece, p.get());
    return { opacity: q.visible ? 1 : 0, transform: [{ translateX: q.x }, { translateY: q.y }] };
  });
  // a hard square: ink edge, flat fill, no radius, no shadow, no blur
  return (
    <Animated.View
      style={[{ position: 'absolute', left: ox - piece.size / 2, top: oy - piece.size / 2, width: piece.size, height: piece.size, backgroundColor: color, borderWidth: 1, borderColor: palette.ink }, a]}
    />
  );
}

/**
 * The Pro purchase burst: motion.confettiPixels (36) hard-edged squares thrown up and let fall in about 1.1 s.
 * Only full motion draws it; with Reduce Motion, calm or in a screenshot build it renders nothing, and the success
 * haptic and the words carry the moment. It never takes a touch, so it can never block input.
 */
export function Confetti({ origin = { x: 0.5, y: 0.62 }, colors = DEFAULT_COLORS }: Props) {
  const mode = useMotionMode();
  const play = celebrationPlan(mode).confetti;
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(() => makePieces(motion.confettiPixels, colors.length), [colors.length]);
  const p = useSharedValue(0);
  useEffect(() => {
    if (!play) return;
    p.set(0);
    p.set(withTiming(1, { duration: CONFETTI_MS, easing: Easing.linear }));
  }, [play, p]);
  if (!play) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {pieces.map((piece, i) => (
        <Bit key={i} piece={piece} p={p} color={colors[piece.colorIndex % colors.length]} ox={width * origin.x} oy={height * origin.y} />
      ))}
    </View>
  );
}
