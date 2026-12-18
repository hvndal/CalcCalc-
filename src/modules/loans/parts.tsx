import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { resolveNumberSyntax, type NumberSyntax } from '../../engine/numberSyntax';
import { centsToRat, type Cents, type Frequency, type LoanErrorCode } from '../../engine/loans';
import { parseYmd, type Ymd } from '../../engine/dates';
import { formatMoney } from '../../features/money';
import { useMode } from '../../features/mode';
import { useSettings } from '../../state/settings';
import { usePro } from '../../state/pro';
import { i18n } from '../../i18n';
import { shotStr } from '../../shot/params';
import { Card, Field, Key, Text, useTheme } from '../../ui';
import { Receipt } from '../../ui/Receipt';
import { getModule, isProFeature, type ProFeature } from '../registry';
import { canOpenTask, TASKS } from '../tasks';
import { errorKey, lengthOf } from './plan';

export const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;

/** The language, its number syntax, and a money formatter for cents. Every number on this screen goes through `m`. */
export function useFormat() {
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax: NumberSyntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  const m = (c: Cents) => formatMoney(centsToRat(c), syntax);
  return { lang, syntax, m };
}

/** Today as a plain date, read once when the screen opens. Screenshot builds can pin it with `?today=2026-12-18`. */
export function useToday(): Ymd {
  const [today] = useState<Ymd>(() => {
    const pinned = parseYmd(shotStr('today', ''));
    if (pinned.ok) return pinned.value;
    const now = new Date();
    return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  });
  return today;
}

export type Access = {
  isPro: boolean;
  /** The payment table (a Pro part of this free module). */
  amortization: boolean;
  /** What extra payments save. */
  extra: boolean;
  /** Rent versus buy: everything, only the free example, or nothing. */
  rentBuy: 'full' | 'example' | 'locked';
};

/**
 * What this person may use. A Pro part of the module (the registry's `proFeatures`) is open to Pro; without Pro a
 * feature is locked unless its task has a free example (`canOpenTask`). Only rent versus buy has one today.
 */
export function useAccess(): Access {
  const isPro = usePro((s) => s.isPro);
  return useMemo(() => {
    const features: readonly ProFeature[] = getModule('loans').proFeatures ?? [];
    const locked = (f: string) => !isPro && isProFeature(f) && features.includes(f);
    const task = (id: string) => TASKS.find((x) => x.id === id);
    const example = (id: string) => { const x = task(id); return !!x && canOpenTask(x, false); };
    const rb = !locked('rent-vs-buy') ? 'full' : example('rent-vs-buy') ? 'example' : 'locked';
    return { isPro, amortization: !locked('amortization'), extra: !locked('extra-payments'), rentBuy: rb };
  }, [isPro]);
}

/** A line of the result card: a name and a number. */
export function Line({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: 4 }}>
      <Text variant={big ? 'bodyBold' : 'body'} style={{ flexShrink: 1, marginEnd: 12 }}>{label}</Text>
      <Text variant={big ? 'digits' : 'bodyBold'} style={DIG}>{value}</Text>
    </View>
  );
}

/** A field that also says in words why it is not accepted (colour alone is not enough). Calm gives the words without the danger colour. */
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

/** Nothing typed yet is a hint; something unreadable is said plainly (no red when calm is on). */
export function NotYet({ typed }: { typed: boolean }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const { calm } = useMode();
  return (
    <Card fill={fill} style={{ padding: 16 }}>
      <Text variant="body" tone={typed && !calm ? 'danger' : 'soft'}>{typed ? t(calm ? 'money.badCalm' : 'money.bad') : t('loans.start')}</Text>
    </Card>
  );
}

/** The engine refused these numbers: say which kind of problem it is, in words. */
export function Refused({ code }: { code: LoanErrorCode }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const { calm } = useMode();
  return (
    <Card fill={fill} style={{ padding: 16 }}>
      <Text variant="body" tone={calm ? 'soft' : 'danger'} accessibilityLiveRegion="polite">{t(errorKey(code))}</Text>
    </Card>
  );
}

/**
 * How the answer was reached, under the result. Study: each line as a sum with its name, printed as a receipt. Calm: the
 * same thing as short sentences. Everyday: one plain sentence, so the answer is never a bare number.
 */
export function Reason({ sums, says, printKey }: { sums: readonly { name: string; sum: string }[]; says: readonly string[]; printKey?: string }) {
  const { t } = useTranslation();
  const { space, calm } = useMode();
  if (calm) return <Receipt style={{ marginTop: 10 }} title={t('money.inWords')} printKey={printKey} lines={says.map((text) => ({ text }))} />;
  if (space === 'study') return <Receipt style={{ marginTop: 10 }} title={t('money.working')} printKey={printKey} lines={sums.map((x) => ({ name: x.name, text: x.sum }))} />;
  return says[0] ? <Text variant="small" tone="soft" style={{ marginTop: 10 }}>{says[0]}</Text> : null;
}

/** The assumptions of a result, in plain words. Always shown: nothing here is advice. */
export function Notes({ keys }: { keys: readonly string[] }) {
  const { t } = useTranslation();
  return (
    <View style={{ marginTop: 8 }}>
      {keys.map((k) => <Text key={k} variant="small" tone="soft" style={{ marginBottom: 4 }}>{t(k)}</Text>)}
    </View>
  );
}

/** "5 years 5 months", "7 months", "no time", in the user's language. */
export function useSpan() {
  const { t } = useTranslation();
  return (periods: number, frequency: Frequency): string => {
    const { years, months } = lengthOf(periods, frequency);
    const parts: string[] = [];
    if (years > 0) parts.push(t('loans.time.years', { count: years }));
    if (months > 0) parts.push(t('loans.time.months', { count: months }));
    return parts.length ? parts.join(' ') : t('loans.time.none');
  };
}

/** The Pro lock: what is behind it, and one button to the paywall. */
export function LockedCard({ title, body }: { title: string; body: string }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  return (
    <Card fill={fill} style={{ padding: 16, marginTop: 14 }}>
      <Text variant="bodyBold">{title}</Text>
      <Text variant="small" tone="soft" style={{ marginTop: 4 }}>{body}</Text>
      <View style={{ height: 48, marginTop: 10 }}>
        <Key kind="primary" feelKind="open" label={t('loans.locked.cta')} onPress={() => router.push('/paywall')} style={{ margin: 0 }} />
      </View>
    </Card>
  );
}
