import React, { useMemo } from 'react';
import { View } from 'react-native';
import { formatValue } from '../../engine/format';
import { resolveNumberSyntax } from '../../engine/numberSyntax';
import type { Rat } from '../../engine/rat';
import type { ShareCard } from '../../features/share';
import { useSettings } from '../../state/settings';
import { i18n } from '../../i18n';
import { Card, ResultLand, ShareLink, Text, useTheme } from '../../ui';
import { ExactView } from '../../ui/Fraction';
import { useSettled } from '../../ui/Receipt';

/** The typewriter face every lab answer is set in. */
export const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;

export const useSyntax = () => {
  const lang = useSettings((s) => s.language) ?? i18n.language;
  return useMemo(() => resolveNumberSyntax(lang), [lang]);
};

export function Exact({ r, size }: { r: Rat; size?: number }) {
  const f = formatValue({ kind: 'rat', r });
  return <ExactView form={f.exact} size={size} />;
}

export const plain = (r: Rat) => formatValue({ kind: 'rat', r }).plain;

/**
 * A result card. It lands (the shared ResultLand, tier 3) once the typing pauses, not on every keystroke: `landKey`
 * is what identifies the result, and the card shows live values meanwhile. An error is shown at once, without motion.
 * `share` puts the share link under the card.
 */
export function Out({ children, error, landKey, share }: { children?: React.ReactNode; error?: string; landKey?: string; share?: ShareCard | null }) {
  const { fill } = useTheme();
  const settled = useSettled(landKey ?? '', 450);
  if (error) {
    return (
      <Card style={{ padding: 16, marginTop: 4 }}>
        <Text variant="body" tone="danger">{error}</Text>
      </Card>
    );
  }
  return (
    <>
      <ResultLand resultKey={settled} skipOn={landKey} minHeight={72}>
        <Card fill={fill} style={{ padding: 16, marginTop: 4 }}>{children}</Card>
      </ResultLand>
      {share ? <View style={{ alignItems: 'flex-end', marginTop: 4 }}><ShareLink card={share} /></View> : null}
    </>
  );
}

/** The share card for a lab result: what was typed, then the answer large. */
export function card(title: string, typed: { label: string; value: string }, answer: { label: string; value: string }, extra: { label: string; value: string }[] = []): ShareCard {
  return { tool: 'lab', title, lines: [typed, ...extra, { ...answer, big: true }] };
}


/** The working of a result: one line per step, in the typewriter face, at most `max` lines (then "…"). */
export function Lines({ title, lines, max = 14 }: { title: string; lines: readonly string[]; max?: number }) {
  if (!lines.length) return null;
  const shown = lines.slice(0, max);
  return (
    <View style={{ marginTop: 12 }}>
      <Text variant="small" tone="soft" style={{ marginBottom: 4 }}>{title}</Text>
      {shown.map((l, i) => <Text key={i} variant="small" style={DIG} selectable>{l}</Text>)}
      {lines.length > max ? <Text variant="small" tone="soft">…</Text> : null}
    </View>
  );
}

/** A whole number typed by a person: digits only, with spaces, commas and thin spaces allowed as separators. */
export function parseBig(text: string): bigint | null {
  const s = text.replace(/[\s,_\u202f\u00a0.]/g, '');
  return /^\d{1,60}$/.test(s) ? BigInt(s) : null;
}
export function parseSigned(text: string): bigint | null {
  const s = text.trim().replace(/^[−–]/, '-').replace(/[\s,_\u202f\u00a0]/g, '');
  return /^-?\d{1,60}$/.test(s) ? BigInt(s) : null;
}
