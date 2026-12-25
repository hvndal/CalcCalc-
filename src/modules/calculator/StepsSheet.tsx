import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ExplainStep } from '../../engine/explain';
import { geometry, palette } from '../../design/tokens';
import type { Mode } from '../../features/mode';
import { useNumberHelp } from '../../features/useNumberHelp';
import { Card } from '../../ui/Card';
import { Press } from '../../ui/Press';
import { Sheet } from '../../ui/Sheet';
import { OnFill, Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';

const MONO = { fontFamily: 'CourierPrime_400Regular' } as const;
const BOLD = { fontFamily: 'CourierPrime_700Bold' } as const;

/** One step, drawn large: the line with the part being worked on marked, then what it becomes. */
function StepCard({ step, index, mode }: { step: ExplainStep; index: number; mode: Mode }) {
  const { t } = useTranslation();
  const { fill, t: th } = useTheme();
  const rule = step.tie ?? step.rule;
  const size = mode.calm ? 22 : 18;
  return (
    <Card style={{ padding: 12, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <View style={{ minWidth: 26, height: 26, paddingHorizontal: 4, borderWidth: geometry.borderThin, borderColor: th.border, alignItems: 'center', justifyContent: 'center', marginEnd: 8 }}>
          <Text variant="small" style={BOLD}>{index + 1}</Text>
        </View>
        <Text variant="bodyBold" style={{ flex: 1 }}>{t(`steps.rule.${rule}.name`)}</Text>
      </View>
      <Text variant="body" style={[MONO, { fontSize: size, lineHeight: size * 1.5 }]} accessibilityLabel={step.before}>
        {step.before.slice(0, step.focus.start)}
        <Text style={[BOLD, { fontSize: size, backgroundColor: fill, color: palette.ink }]}>{step.before.slice(step.focus.start, step.focus.end)}</Text>
        {step.before.slice(step.focus.end)}
      </Text>
      <Text variant="body" style={[MONO, { fontSize: size, lineHeight: size * 1.5 }]}>
        {step.operation} = <Text style={[BOLD, { fontSize: size }]}>{step.result}</Text>
      </Text>
      {mode.space === 'study' && !mode.calm ? null : (
        <Text variant={mode.calm ? 'body' : 'small'} tone="soft" style={{ marginTop: 6 }}>{t(`steps.rule.${rule}.why`)}</Text>
      )}
    </Card>
  );
}

function Body({ steps, answer, mode }: { steps: ExplainStep[]; answer: string; mode: Mode }) {
  const { t } = useTranslation();
  const { accent } = useTheme();
  const [upTo, setUpTo] = useState(1);
  const oneAtATime = useNumberHelp().steps;
  const visible = oneAtATime ? steps.slice(0, upTo) : steps;
  const done = visible.length === steps.length;
  return (
    <>
      <Text variant="small" tone="soft" style={{ marginBottom: 2 }}>{t('steps.start')}</Text>
      <Text variant="body" style={[BOLD, { fontSize: 20, lineHeight: 28, marginBottom: 10 }]}>{steps[0].before}</Text>
      {visible.map((s, i) => <StepCard key={i} step={s} index={i} mode={mode} />)}
      {done ? (
        <Card fill={palette.cream} style={{ padding: 12, marginBottom: 6 }}>
          <OnFill.Provider value>
            <Text variant="small" tone="soft">{t('steps.answer')}</Text>
            <Text variant="digits" style={[BOLD, { fontSize: 30, lineHeight: 36 }]}>{answer}</Text>
          </OnFill.Provider>
        </Card>
      ) : (
        <>
          <Press onPress={() => setUpTo((n) => n + 1)} accessibilityRole="button" accessibilityLabel={t('steps.next')} style={{ marginBottom: 6 }}>
            <Card fill={accent} shadow={geometry.shadow.key} style={{ minHeight: 52, alignItems: 'center', justifyContent: 'center' }}>
              <OnFill.Provider value={false}>
                <Text variant="bodyBold" tone="onAccent">{t('steps.next')}</Text>
              </OnFill.Provider>
            </Card>
            <Text variant="small" tone="soft" style={{ textAlign: 'center', marginTop: 8 }}>{t('steps.count', { n: visible.length, total: steps.length })}</Text>
          </Press>
          <Press onPress={() => setUpTo(steps.length)} accessibilityRole="button" accessibilityLabel={t('lab.steps.showAll')} style={{ minHeight: geometry.hit, justifyContent: 'center', alignItems: 'center' }}>
            <Text variant="small" tone="accent">{t('lab.steps.showAll')}</Text>
          </Press>
        </>
      )}
    </>
  );
}

/**
 * The working, opened from the card's "show steps" or from the answer's menu. Every step at once, unless "one step at a
 * time" is on (number help, or the calm view). The body mounts on opening, so each opening starts at the first step.
 */
export function StepsSheet({ visible, onClose, steps, answer, mode }: { visible: boolean; onClose: () => void; steps: ExplainStep[] | null; answer: string; mode: Mode }) {
  const { t } = useTranslation();
  return (
    <Sheet visible={visible && !!steps} onClose={onClose} title={t('steps.title')}>
      {visible && steps ? <Body steps={steps} answer={answer} mode={mode} /> : null}
    </Sheet>
  );
}
