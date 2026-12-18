import React, { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type AccessibilityRole, type StyleProp, type ViewStyle } from 'react-native';
import type { ComponentType } from 'react';
import type { GlassContainerProps, GlassViewProps } from 'expo-glass-effect';
import { geometry } from '../design/tokens';
import type { Feel } from '../feel/feel';
import { useMotionMode } from './Motion';
import { Press } from './Press';
import { useTheme } from './theme';
import { createGlassSlots, glassTint, shouldRenderGlass } from './glassPlan';

/**
 * Liquid Glass for the floating layer only (back control, switcher, transient knob state). Never behind keys, cards or
 * results. Everywhere glass cannot be drawn (web, Android, iOS below 26, a beta without the API, Reduce Transparency on,
 * jest) the same element is a flat paper chip with the 2 pt ink outline and the hard shadow, which is the finished zine
 * version. Glass could not be seen rendering when this was written: it needs an iOS 26 device.
 *
 * expo-glass-effect is loaded lazily and only on iOS, inside try/catch. On web the package resolves to its own plain View
 * fallback (build/GlassView.js, isLiquidGlassAvailable returns false), so no platform file is needed.
 */
interface Native {
  GlassView: ComponentType<GlassViewProps>;
  GlassContainer: ComponentType<GlassContainerProps>;
  api: boolean;
  liquid: boolean;
}

let cached: Native | null | undefined;
function native(): Native | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (Platform.OS !== 'ios') return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const m = require('expo-glass-effect') as typeof import('expo-glass-effect');
    // the API check goes first: on some iOS 26 betas the effect itself crashes without it
    const api = m.isGlassEffectAPIAvailable();
    const liquid = api && m.isLiquidGlassAvailable();
    cached = api && liquid ? { GlassView: m.GlassView, GlassContainer: m.GlassContainer, api, liquid } : null;
  } catch {
    cached = null;
  }
  return cached;
}

/** One shared count, so a screen can never hold more than four glass elements. */
const slots = createGlassSlots();

/** True when glass may be drawn right now. Flat (false) while Reduce Transparency is unknown, and it follows changes. */
export function useGlassOn(): boolean {
  const cap = native(); // cached for the life of the app
  const [reduce, setReduce] = useState<boolean | null>(null);
  useEffect(() => {
    if (!cap) return;
    let alive = true;
    AccessibilityInfo.isReduceTransparencyEnabled().then((v) => { if (alive) setReduce(v); }, () => { if (alive) setReduce(true); });
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', (v) => setReduce(v));
    return () => { alive = false; sub.remove(); };
  }, [cap]);
  return shouldRenderGlass({ platform: Platform.OS, api: !!cap?.api, liquid: !!cap?.liquid, reduceTransparency: reduce });
}

/** Claims one of the four glass slots while `want` is true. False means draw the flat version. */
function useGlassSlot(want: boolean): boolean {
  const id = useId();
  useEffect(() => {
    if (!want) return;
    slots.claim(id);
    return () => slots.release(id);
  }, [want, id]);
  // the store notifies on claim and release, so this re-renders without setting state inside the effect
  return useSyncExternalStore(slots.subscribe, () => slots.has(id), () => false) && want;
}

interface ChipProps {
  children: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
  accessibilityRole?: AccessibilityRole;
  /** What the touch feels like; navigation is 'open' by default. */
  kind?: Feel;
  style?: StyleProp<ViewStyle>;
}

const SH = geometry.shadow.pill;

/**
 * A small floating control: regular glass where it can be drawn, otherwise a flat paper chip with an ink outline and a
 * hard shadow. Text inside stays ink; the glass tint is the accent at low strength and never carries text.
 */
export function GlassChip({ children, onPress, accessibilityLabel, accessibilityHint, accessibilityRole = 'button', kind = 'open', style }: ChipProps) {
  const { t, accent, themeId } = useTheme();
  const on = useGlassOn();
  const slot = useGlassSlot(on);
  const cap = native();
  const face = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: geometry.radius.pill,
  };
  return (
    <Press
      kind={kind}
      onPress={onPress}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={[{ minHeight: geometry.hit, justifyContent: 'center' }, style]}
    >
      {slot && cap ? (
        <View style={{ marginRight: SH, marginBottom: SH }}>
          <cap.GlassView
            glassEffectStyle="regular"
            tintColor={glassTint(accent)}
            colorScheme={themeId === 'carbon' ? 'dark' : 'light'}
            isInteractive
            style={[face, { overflow: 'hidden' }]}
          >
            {children}
          </cap.GlassView>
        </View>
      ) : (
        <View style={{ marginRight: SH, marginBottom: SH }}>
          <View style={{ position: 'absolute', left: SH, top: SH, right: -SH, bottom: -SH, borderRadius: geometry.radius.pill, backgroundColor: t.shadow }} />
          <View style={[face, { backgroundColor: t.surface, borderWidth: geometry.border, borderColor: t.border }]}>{children}</View>
        </View>
      )}
    </Press>
  );
}

/**
 * Glass chips that merge as they come close (GlassContainer). Flat: a plain row. Put GlassChip children inside; each
 * one still decides for itself whether it draws glass.
 */
export function GlassBar({ children, spacing = 12, style }: { children: React.ReactNode; spacing?: number; style?: StyleProp<ViewStyle> }) {
  const on = useGlassOn();
  const cap = native();
  const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' };
  if (on && cap) return <cap.GlassContainer spacing={spacing} style={[row, style]}>{children}</cap.GlassContainer>;
  return <View style={[row, style]}>{children}</View>;
}

/**
 * The transient glass state of a control that is being touched (Apple's exception for toggles and sliders): a layer
 * under the control's content that is glass while `touched` and clear otherwise. It is toggled with the documented style
 * switch (regular / none), not with opacity. Flat: it renders nothing, the press state of the control is the feedback.
 */
export function TouchGlass({ touched, radius = 0, style }: { touched: boolean; radius?: number; style?: StyleProp<ViewStyle> }) {
  const { accent, themeId } = useTheme();
  const mode = useMotionMode();
  const on = useGlassOn();
  // the layer exists only while touched and while it fades back out, so idle screens hold no glass slot
  const [keep, setKeep] = useState(touched);
  if (touched && !keep) setKeep(true); // adjusted while rendering, as React allows
  useEffect(() => {
    if (touched) return;
    const id = setTimeout(() => setKeep(false), 320);
    return () => clearTimeout(id);
  }, [touched]);
  const slot = useGlassSlot(on && keep);
  const cap = native();
  if (!slot || !cap) return null;
  return (
    <cap.GlassView
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      glassEffectStyle={{ style: touched ? 'regular' : 'none', animate: mode === 'full', animationDuration: 0.2 }}
      tintColor={glassTint(accent)}
      colorScheme={themeId === 'carbon' ? 'dark' : 'light'}
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }, style]}
    />
  );
}

interface CtaProps {
  children: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  disabled?: boolean;
  busy?: boolean;
  /** What to draw where glass cannot be drawn: the finished flat version (a retintable key). */
  fallback: React.ReactNode;
}

/**
 * A wide call to action on the floating layer (the paywall's buy button): regular glass, tinted with the accent at low
 * strength, where glass can be drawn; `fallback` (the flat key with its hard shadow) everywhere else. Text stays ink.
 * It takes one of the four glass slots; when none is free it is the fallback too.
 */
export function GlassCta({ children, onPress, accessibilityLabel, disabled, busy, fallback }: CtaProps) {
  const { accent, themeId } = useTheme();
  const on = useGlassOn();
  const slot = useGlassSlot(on);
  const cap = native();
  if (!slot || !cap) return <>{fallback}</>;
  return (
    <Press
      kind="open"
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      style={{ flex: 1, minHeight: 64, opacity: disabled ? 0.5 : 1 }}
    >
      <cap.GlassView
        glassEffectStyle="regular"
        tintColor={glassTint(accent, 0.3)}
        colorScheme={themeId === 'carbon' ? 'dark' : 'light'}
        isInteractive
        style={{ minHeight: 64, borderRadius: geometry.radius.pill, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
      >
        {children}
      </cap.GlassView>
    </Press>
  );
}
