import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Press } from '../../ui/Press';
import { useTranslation } from 'react-i18next';
import { explain, type ExplainStep } from '../../engine/explain';
import type { NumberSyntax } from '../../engine/numberSyntax';
import { geometry, palette } from '../../design/tokens';
import type { Mode } from '../../features/mode';
import { useNumberHelp } from '../../features/useNumberHelp';
import { Card } from '../../ui/Card';
import { Sheet } from '../../ui/Sheet';
import { OnFill, Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';

const MONO = { fontFamily: 'CourierPrime_400Regular' } as const;
const MONO_BOLD = { fontFamily: 'CourierPrime_700Bold' } as const;

/** The working of a line, or null when there is nothing to break down (one number, or a line the engine cannot read). */
export function useSteps(expr: string, syntax: NumberSyntax): ExplainStep[] | null {
  return useMemo(() => {
    if (!expr.trim()) return null;
    const out = explain(expr, { syntax });
    return out.ok && !out.truncated && out.steps.length > 0 ? out.steps : null;
  }, [expr, syntax]);
}

/** The rule a step is shown under: a tie between equals is "left to right", otherwise the rank of the operation. */
const ruleOf = (s: ExplainStep) => s.tie ?? s.rule;

/**
 * Study space: the working written into the display as you type, one line per step, each with its
 * rule named. At most `max` lines; the rest are behind the "steps" link.
 */
export function WorkingLines({ steps, max = 3 }: { steps: ExplainStep[]; max?: number }) {
  const { t } = useTranslation();
  const shown = steps.slice(0, max);
  const more = steps.length - shown.length;
  return (
    <View accessibilityLabel={t('steps.title')} style={{ alignSelf: 'stretch', marginVertical: 6 }}>
      {shown.map((s, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingVertical: 1 }}>
          <Text variant="micro" tone="soft" style={{ flexShrink: 1, marginEnd: 8 }} numberOfLines={1}>{t(`steps.rule.${ruleOf(s)}.name`)}</Text>
          <Text variant="small" style={MONO} numberOfLines={1}>{s.operation} = <Text variant="small" style={MONO_BOLD}>{s.result}</Text></Text>
        </View>
      ))}
      {more > 0 ? <Text variant="micro" tone="soft" style={{ textAlign: 'right' }}>{t('steps.more', { count: more })}</Text> : null}
    </View>
  );
}

/** One step, drawn large: the line, with the part being worked on marked in the tool's colour, then what it becomes. */
function StepCard({ step, index, mode }: { step: ExplainStep; index: number; mode: Mode }) {
  const { t } = useTranslation();
  const { fill, t: th } = useTheme();
  const pre = step.before.slice(0, step.focus.start);
  const mid = step.before.slice(step.focus.start, step.focus.end);
  const post = step.before.slice(step.focus.end);
  const rule = ruleOf(step);
  const size = mode.calm ? 22 : 18;
  return (
    <Card style={{ padding: 12, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <View style={{ minWidth: 26, height: 26, paddingHorizontal: 4, borderWidth: geometry.borderThin, borderColor: th.border, alignItems: 'center', justifyContent: 'center', marginEnd: 8 }}>
          <Text variant="small" style={MONO_BOLD}>{index + 1}</Text>
        </View>
        <Text variant="bodyBold" style={{ flex: 1 }}>{t(`steps.rule.${rule}.name`)}</Text>
      </View>
      <Text variant="body" style={[MONO, { fontSize: size, lineHeight: size * 1.5 }]} accessibilityLabel={step.before}>
        {pre}
        <Text style={[MONO_BOLD, { fontSize: size, backgroundColor: fill, color: palette.ink }]}>{mid}</Text>
        {post}
      </Text>
      <Text variant="body" style={[MONO, { fontSize: size, lineHeight: size * 1.5 }]}>
        {step.operation} = <Text style={[MONO_BOLD, { fontSize: size }]}>{step.result}</Text>
      </Text>
      {/* the reason is always written out: nothing here has to be remembered. Study keeps it to the rule's name above. */}
      {mode.space === 'study' && !mode.calm ? null : (
        <Text variant={mode.calm ? 'body' : 'small'} tone="soft" style={{ marginTop: 6 }}>{t(`steps.rule.${rule}.why`)}</Text>
      )}
    </Card>
  );
}

interface LinkProps {
  steps: ExplainStep[] | null;
  /** The answer as the display shows it. */
  answer: string;
  mode: Mode;
}

/**
 * The "steps" link and its sheet. Every step is shown at once, unless "one step at a time" is on (number help, or the
 * calm view): then they come one at a time, on tap, never on their own, with "show all" beside them.
 */
export function StepsLink({ steps, answer, mode }: LinkProps) {
  const { t } = useTranslation();
  const { accent } = useTheme();
  const [open, setOpen] = useState(false);
  const [upTo, setUpTo] = useState(1);
  const oneAtATime = useNumberHelp().steps;
  if (!steps) return null;
  const visible = oneAtATime ? steps.slice(0, upTo) : steps;
  const done = visible.length === steps.length;
  return (
    <>
      <Press onPress={() => { setUpTo(1); setOpen(true); }} accessibilityRole="button" accessibilityLabel={t('steps.link')} style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
        <Text variant={mode.calm ? 'bodyBold' : 'small'} tone="accent">{t('steps.link')} ({steps.length})</Text>
      </Press>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('steps.title')}>
        <Text variant="small" tone="soft" style={{ marginBottom: 2 }}>{t('steps.start')}</Text>
        <Text variant="body" style={[MONO_BOLD, { fontSize: 20, lineHeight: 28, marginBottom: 10 }]}>{steps[0].before}</Text>
        {visible.map((s, i) => <StepCard key={i} step={s} index={i} mode={mode} />)}
        {done ? (
          <Card fill={palette.cream} style={{ padding: 12, marginBottom: 6 }}>
            <Text variant="small" tone="soft">{t('steps.answer')}</Text>
            <Text variant="digits" style={[MONO_BOLD, { fontSize: 30, lineHeight: 36 }]}>{answer}</Text>
          </Card>
        ) : (
          <Press onPress={() => setUpTo((n) => n + 1)} accessibilityRole="button" accessibilityLabel={t('steps.next')} style={{ marginBottom: 6 }}>
            <Card fill={accent} shadow={geometry.shadow.key} style={{ minHeight: 52, alignItems: 'center', justifyContent: 'center' }}>
              <OnFill.Provider value={false}>
                <Text variant="bodyBold" tone="onAccent">{t('steps.next')}</Text>
              </OnFill.Provider>
            </Card>
            <Text variant="small" tone="soft" style={{ textAlign: 'center', marginTop: 8 }}>{t('steps.count', { n: visible.length, total: steps.length })}</Text>
          </Press>
        )}
        {done ? null : (
          <Press onPress={() => setUpTo(steps.length)} accessibilityRole="button" accessibilityLabel={t('lab.steps.showAll')} style={{ minHeight: geometry.hit, justifyContent: 'center', alignItems: 'center' }}>
            <Text variant="small" tone="accent">{t('lab.steps.showAll')}</Text>
          </Press>
        )}
      </Sheet>
    </>
  );
}
