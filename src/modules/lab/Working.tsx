import React, { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { geometry } from '../../design/tokens';
import { Card } from '../../ui/Card';
import { Press } from '../../ui/Press';
import { Rule } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import { DIG } from './kit';

/** One line of working. `name`, `words` and `why` are there for named rules; a plain engine line has only its text. */
export interface WorkItem {
  name?: string;
  words?: string;
  line: string;
  whyTitle?: string;
  why?: string;
}

/** The working of a result, all of it: the rule's name beside what it did, at most `max` lines (then "…"). */
export function WorkingRows({ items, max = 14, action }: { items: readonly WorkItem[]; max?: number; action?: React.ReactNode }) {
  const { t } = useTranslation();
  const { width, fontScale } = useWindowDimensions();
  if (!items.length) return null;
  // the names stand in a column beside their lines; when a word would be broken there, they go above instead
  const column = (Math.min(width, 520) - 70) * 0.32;
  const longest = Math.max(0, ...items.flatMap((it) => (it.name ?? '').split(/[\s-]+/).map((w) => w.length)));
  const stacked = longest * 7.8 * Math.min(fontScale, 1.6) > column;
  return (
    <View style={{ marginTop: action ? 0 : 6 }}>
      {action ? null : <Rule />}
      {/* with a control, the title and it share one row */}
      <View style={action ? { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 } : { marginBottom: 6 }}>
        <Text variant="micro" tone="soft" style={{ flexShrink: 1 }}>{t('lab.working')}</Text>
        {action}
      </View>
      {items.slice(0, max).map((it, i) => (
        <View key={i} style={{ flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'stretch' : 'flex-start', columnGap: 10, marginBottom: 8 }}>
          {it.name ? <Text variant="bodyBold" style={{ width: stacked ? undefined : '32%', fontSize: 13, lineHeight: 18 }}>{it.name}</Text> : null}
          <Text variant="small" style={[DIG, stacked ? null : { flex: 1 }]} selectable>{it.line}</Text>
        </View>
      ))}
      {items.length > max ? <Text variant="small" tone="soft">…</Text> : null}
    </View>
  );
}

function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ minHeight: geometry.hit, minWidth: geometry.hit, justifyContent: 'center', alignItems: 'flex-end' }}>
      <Text variant="bodyBold" tone="accent" style={{ fontSize: 13, lineHeight: 18 }}>{label}</Text>
    </Press>
  );
}

/** The same working one step at a time: nothing moves until a button is pressed. "show all" gives the whole list. */
export function OneStep({ items }: { items: readonly WorkItem[] }) {
  const { t } = useTranslation();
  const { t: th, accentInk } = useTheme();
  const [at, setAt] = useState(0);
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  const i = Math.min(at, items.length - 1);
  const it = items[i];
  // one box and one face for both states: only the fill, the shadow and the dashes change (the design's step buttons)
  const button = (label: string, on: boolean, primary: boolean, press: () => void) => (
    <Press sink onPress={() => { if (on) press(); }} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !on }} style={{ flex: 1 }}>
      <View
        style={{
          flexGrow: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8,
          borderWidth: geometry.border, borderStyle: on ? 'solid' : 'dashed', borderColor: th.border,
          backgroundColor: on && primary ? accentInk : th.surface,
          boxShadow: on ? `${geometry.shadow.key}px ${geometry.shadow.key}px 0px ${th.shadow}` : undefined,
        }}
      >
        <Text variant="bodyBold" style={{ textAlign: 'center', ...(on && primary ? { color: th.onAccent } : null) }}>{label}</Text>
      </View>
    </Press>
  );
  if (all) {
    return (
      <Card style={{ paddingHorizontal: 14, paddingVertical: 6, marginTop: 12 }}>
        <WorkingRows items={items} max={items.length} action={<TextLink label={t('lab.steps.oneAtATime')} onPress={() => setAll(false)} />} />
      </Card>
    );
  }
  return (
    <>
      <Card style={{ paddingHorizontal: 14, paddingBottom: 12, marginTop: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 }}>
          <Text variant="micro" tone="soft" accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>{t('steps.count', { n: i + 1, total: items.length })}</Text>
          <TextLink label={t('lab.steps.showAll')} onPress={() => setAll(true)} />
        </View>
        {it.name ? <Text variant="bodyBold" style={{ marginBottom: 6 }}>{it.name}</Text> : null}
        {it.words ? <Text variant="body" style={{ marginBottom: 8 }}>{it.words}</Text> : null}
        <Text variant="body" style={DIG} selectable>{it.line}</Text>
        {it.why ? (
          <>
            <Rule />
            <Text variant="micro" tone="soft" style={{ marginBottom: 4 }}>{it.whyTitle}</Text>
            <Text variant="small">{it.why}</Text>
          </>
        ) : null}
      </Card>
      {items.length > 1 ? (
        <View style={{ flexDirection: 'row', columnGap: 12, marginTop: 12 }}>
          {button(t('lab.steps.previous'), i > 0, false, () => setAt(i - 1))}
          {button(t('steps.next'), i < items.length - 1, true, () => setAt(i + 1))}
        </View>
      ) : null}
    </>
  );
}
