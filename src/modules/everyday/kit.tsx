import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useMode } from '../../features/mode';
import { Card, Field, Text, useTheme } from '../../ui';
import { Receipt } from '../../ui/Receipt';

/**
 * The few pieces every everyday screen (dates, grades, BMI) shares, the same way money.tsx builds its own:
 * a labelled result line, a field that says in words why it is not accepted, the notice for "nothing to show yet",
 * the working under a result (a receipt in study and calm, one sentence in everyday) and the short notes.
 */
export const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;

export function Line({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: 4, columnGap: 12 }}>
      <Text variant={big ? 'bodyBold' : 'body'} style={{ flexShrink: 1 }}>{label}</Text>
      <Text variant={big ? 'digits' : 'bodyBold'} style={[DIG, { flexShrink: 1, textAlign: 'right' }]}>{value}</Text>
    </View>
  );
}

/** A field that also says in words why it is not accepted; calm gives the same words without the danger colour. */
export function Fld({ example, ...field }: React.ComponentProps<typeof Field> & { example: string }) {
  const { t } = useTranslation();
  const { calm } = useMode();
  const flex = field.flex;
  return (
    <View style={{ flex }}>
      <Field {...field} flex={undefined} />
      {field.invalid ? (
        <Text variant="small" tone={calm ? 'soft' : 'danger'} accessibilityLiveRegion="polite" style={{ marginTop: -8, marginBottom: 10 }}>
          {t(calm ? 'money.reasonCalm' : 'money.reason', { field: field.label, example })}
        </Text>
      ) : null}
    </View>
  );
}

/** Nothing to show yet: a hint, or (when `problem`) what is wrong, said plainly and without red when calm is on. */
export function Notice({ text, problem }: { text: string; problem?: boolean }) {
  const { fill } = useTheme();
  const { calm } = useMode();
  return (
    <Card fill={fill} style={{ padding: 16 }}>
      <Text variant="body" tone={problem && !calm ? 'danger' : 'soft'} accessibilityLiveRegion="polite">{text}</Text>
    </Card>
  );
}

/**
 * How the answer was reached, under the result. Study: each line as a sum with its name, printed as a receipt.
 * Calm: the same thing as short sentences. Everyday: one plain sentence, so the answer is never a bare number.
 */
export function Working({ sums, says, line }: { sums: readonly { name: string; sum: string }[]; says: readonly string[]; line?: string }) {
  const { t } = useTranslation();
  const { space, calm } = useMode();
  if (calm) return <Receipt style={{ marginTop: 10 }} title={t('money.inWords')} lines={says.map((text) => ({ text }))} />;
  if (space === 'study') return <Receipt style={{ marginTop: 10 }} title={t('money.working')} lines={sums.map((x) => ({ name: x.name, text: x.sum }))} />;
  const one = line ?? says[0];
  return one ? <Text variant="small" tone="soft" style={{ marginTop: 10 }}>{one}</Text> : null;
}

/** The short plain-language notes of a result (assumptions, what the number is not). Always shown, in every mode. */
export function Notes({ lines }: { lines: readonly string[] }) {
  if (!lines.length) return null;
  return (
    <View style={{ marginTop: 4, marginBottom: 6 }} accessibilityRole="summary">
      {lines.map((text, i) => (
        <Text key={i} variant="small" tone="soft" style={{ marginTop: i ? 4 : 0 }}>{text}</Text>
      ))}
    </View>
  );
}
