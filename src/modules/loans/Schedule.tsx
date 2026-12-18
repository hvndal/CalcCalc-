import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Amortization } from '../../engine/loans';
import { Card, Key, Pill, Row, Text, useTheme } from '../../ui';
import { StackBar, Swatch } from './charts';
import { DIG, LockedCard, useFormat, useSpan, type Access } from './parts';
import { byYear, dateText } from './plan';

const PAGE = 60;

function Cell({ children, flex, head, end }: { children: string; flex: number; head?: boolean; end?: boolean }) {
  return (
    <Text
      variant={head ? 'micro' : 'small'}
      tone={head ? 'soft' : 'ink'}
      numberOfLines={1}
      adjustsFontSizeToFit
      style={[{ flex, textAlign: end ? 'right' : 'left', paddingHorizontal: 2 }, head ? null : DIG]}
    >
      {children}
    </Text>
  );
}

/**
 * The payment table (Pro): the split of everything paid between the loan itself and interest as one bar, then the table by
 * year, or payment by payment (sixty at a time, so a 30-year loan never lays out 360 rows at once). Without Pro it is a lock.
 */
export function Schedule({ am, access, drawKey }: { am: Amortization; access: Access; drawKey: string }) {
  const { t } = useTranslation();
  const { fill, t: th } = useTheme();
  const { m, lang } = useFormat();
  const span = useSpan();
  const [each, setEach] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const { summary, rows } = am;
  const years = useMemo(() => byYear(rows, summary.frequency), [rows, summary.frequency]);
  if (!access.amortization) return <LockedCard title={t('loans.locked.table')} body={t('loans.locked.tableBody')} />;

  const barLabel = t('loans.bar.label', { principal: m(summary.principal), interest: m(summary.totalInterest) });
  return (
    <Card fill={fill} style={{ padding: 16, marginTop: 14 }}>
      <Text variant="bodyBold">{t('loans.table.title')}</Text>
      <Text variant="small" tone="soft" style={{ marginTop: 2, marginBottom: 10 }}>
        {t('loans.table.lasts', { span: span(summary.periods, summary.frequency), count: summary.periods })}
      </Text>
      <StackBar principal={summary.principal} interest={summary.totalInterest} drawKey={drawKey} label={barLabel} />
      <Row style={{ marginTop: 8, marginBottom: 6 }}>
        <Swatch kind="fill" text={`${t('loans.bar.principal')} ${m(summary.principal)}`} />
        <Swatch kind="ink" text={`${t('loans.bar.interest')} ${m(summary.totalInterest)}`} />
      </Row>
      <Row style={{ marginTop: 6, marginBottom: 10 }}>
        <Pill label={t('loans.table.byYear')} selected={!each} onPress={() => setEach(false)} />
        <Pill label={t('loans.table.each')} selected={each} onPress={() => { setEach(true); setShown(PAGE); }} />
      </Row>
      <View style={{ borderTopWidth: 1, borderColor: th.border }}>
        <View style={{ flexDirection: 'row', paddingVertical: 6 }}>
          <Cell head flex={1.1}>{each ? t('loans.table.payment') : t('loans.table.year')}</Cell>
          <Cell head end flex={1.3}>{t('loans.bar.interest')}</Cell>
          <Cell head end flex={1.3}>{t('loans.bar.principal')}</Cell>
          <Cell head end flex={1.5}>{t('loans.table.balance')}</Cell>
        </View>
        {each
          ? rows.slice(0, shown).map((r) => (
            <View
              key={r.n}
              accessible
              accessibilityLabel={t('loans.table.rowSay', { n: r.n, date: dateText(r.date, lang), interest: m(r.interest), principal: m(r.principal), balance: m(r.balance) })}
              style={{ flexDirection: 'row', paddingVertical: 4, borderTopWidth: 1, borderColor: th.border }}
            >
              <Cell flex={1.1}>{r.date ? dateText(r.date, lang) : String(r.n)}</Cell>
              <Cell end flex={1.3}>{m(r.interest)}</Cell>
              <Cell end flex={1.3}>{m(r.principal)}</Cell>
              <Cell end flex={1.5}>{m(r.balance)}</Cell>
            </View>
          ))
          : years.map((y) => (
            <View
              key={y.year}
              accessible
              accessibilityLabel={t('loans.table.yearSay', { year: y.year, interest: m(y.interest), principal: m(y.principal), balance: m(y.balance) })}
              style={{ flexDirection: 'row', paddingVertical: 4, borderTopWidth: 1, borderColor: th.border }}
            >
              <Cell flex={1.1}>{String(y.year)}</Cell>
              <Cell end flex={1.3}>{m(y.interest)}</Cell>
              <Cell end flex={1.3}>{m(y.principal)}</Cell>
              <Cell end flex={1.5}>{m(y.balance)}</Cell>
            </View>
          ))}
      </View>
      {each && shown < rows.length ? (
        <View style={{ height: 48, marginTop: 10 }}>
          <Key label={t('loans.table.more', { count: Math.min(PAGE, rows.length - shown) })} onPress={() => setShown((n) => n + PAGE)} style={{ margin: 0 }} />
        </View>
      ) : null}
      <Text variant="small" tone="soft" style={{ marginTop: 10 }}>{t('loans.table.last', { amount: m(summary.lastPayment) })}</Text>
    </Card>
  );
}
