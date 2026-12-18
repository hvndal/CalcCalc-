/**
 * The decisions behind Liquid Glass, as plain functions (no React, no native modules), so they can be tested.
 * Where glass lives and why: docs/design/calcCalc-design-brief.md section 4.
 */

/** No more than four glass elements on one screen (brief section 4, rule 3). */
export const GLASS_LIMIT = 4;

export interface GlassGate {
  platform: string;
  /** isGlassEffectAPIAvailable(): some iOS 26 betas lack the API and crash without this check. */
  api: boolean;
  /** isLiquidGlassAvailable(): the compiled app can draw the effect. */
  liquid: boolean;
  /** AccessibilityInfo.isReduceTransparencyEnabled(); null until the answer arrives. */
  reduceTransparency: boolean | null;
}

/**
 * Glass is drawn only when the API and the effect are both there and Reduce Transparency is known to be off.
 * While Reduce Transparency is still unknown (null) the flat version shows: it is the finished zine version.
 */
export function shouldRenderGlass(g: GlassGate): boolean {
  return g.platform === 'ios' && g.api && g.liquid && g.reduceTransparency === false;
}

/** First come, first served slots, so a screen can never draw more than `limit` glass elements. */
export function createGlassSlots(limit: number = GLASS_LIMIT) {
  const held = new Set<string>();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  return {
    claim(id: string): boolean {
      if (held.has(id)) return true;
      if (held.size >= limit) return false;
      held.add(id);
      notify();
      return true;
    },
    release(id: string): void { if (held.delete(id)) notify(); },
    has(id: string): boolean { return held.has(id); },
    count(): number { return held.size; },
    subscribe(l: () => void): () => void { listeners.add(l); return () => { listeners.delete(l); }; },
  };
}

/**
 * The accent at low strength, as an 8 digit hex colour, for glass tint. Glass never carries text, so a faint tint is
 * all it needs. Returns undefined for anything that is not a 6 digit hex colour (the glass is then untinted).
 */
export function glassTint(accent: string, strength = 0.18): string | undefined {
  const m = /^#([0-9a-f]{6})$/i.exec(accent);
  if (!m) return undefined;
  const a = Math.round(Math.min(1, Math.max(0, strength)) * 255);
  return `#${m[1]}${a.toString(16).padStart(2, '0')}`.toUpperCase();
}

/** Where the tab block and underline sit: tabs share the width equally, split by `divider`-wide rules. */
export function tabGeometry(containerWidth: number, count: number, divider: number): { tabWidth: number; x: (index: number) => number } {
  const n = Math.max(1, count);
  const inner = Math.max(0, containerWidth - divider * (n - 1));
  const tabWidth = inner / n;
  return { tabWidth, x: (index) => index * (tabWidth + divider) };
}

/** Horizontal travel of a knob or underline. A translate does not flip in right-to-left layouts, so the sign does. */
export function slideX(progress: number, distance: number, rtl: boolean): number {
  'worklet';
  return (rtl ? -1 : 1) * progress * distance;
}

/** Which dot is lit and how wide each dot is: the active one is wider, so colour is not the only signal. */
export function dotWidth(active: boolean): number {
  'worklet';
  return active ? 44 : 22;
}

/** Whether the Next key may be pressed: the who and level steps need an answer first. */
export function canAdvance(step: number, a: { who: unknown; level: unknown }): boolean {
  if (step === 1) return !!a.who;
  if (step === 2) return !!a.level;
  return true;
}
