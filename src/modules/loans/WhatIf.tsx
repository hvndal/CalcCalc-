import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { LoanInput } from '../../engine/loans';
import { Card, Pill, ResultLand, Row, Rule, Text, useTheme } from '../../ui';
import { useSettled } from '../../ui/Receipt';
import { Fld, Line, LockedCard, Reason, Refused, useFormat, useSpan, type Access } from './parts';
import { dateText, readNumber, readWhole, whatIf } from './plan';

/**
 * What extra payments save (Pro): an amount on every payment, a one-time payment, or paying half every two weeks. The
 * answer is the same loan with and without the change, in time and in interest. Without Pro it is a lock.
 */
export function WhatIf({ loan, access }: { loan: LoanInput; access: Access }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const { syntax, m, lang } = useFormat();
  const span = useSpan();
  const [extra, setExtra] = useState('100');
  const [lump, setLump] = useState('');
  const [at, setAt] = useState('1');
  const [biweekly, setBiweekly] = useState(false);

  // keyed on the typed text, so a re-render that changes nothing does not run the loan twice again
  const parsed = useMemo(() => {
    const extraRat = extra.trim() ? readNumber(extra, syntax) : null;
    const lumpRat = lump.trim() ? readNumber(lump, syntax) : null;
    const atN = readWhole(at, syntax);
    const bad = (!!extra.trim() && !extraRat) || (!!lump.trim() && (!lumpRat || !atN));
    const out = bad
      ? null
      : whatIf({
        loan,
        biweekly,
        extraPerPeriod: extraRat ?? undefined,
        lump: lumpRat && atN ? { period: atN, amount: lumpRat } : undefined,
      });
    return { extraRat, lumpRat, atN, out };
  }, [extra, lump, at, biweekly, loan, syntax]);
  const { extraRat, lumpRat, atN, out } = parsed;
  const live = out?.ok ? `${out.value.interestSaved}|${out.value.monthsSaved}` : '';
  const landed = useSettled(live, 450);
  if (!access.extra) return <LockedCard title={t('loans.locked.extra')} body={t('loans.locked.extraBody')} />;

  const w = out?.ok ? out.value : null;
  const eg = m(10000n);
  return (
    <Card fill={fill} style={{ padding: 16, marginTop: 14 }}>
      <Text variant="bodyBold" style={{ marginBottom: 8 }}>{t('loans.extra.title')}</Text>
      <Fld example={eg} label={t('loans.extra.each')} value={extra} onChangeText={setExtra} keyboardType="decimal-pad" digits invalid={!!extra.trim() && !extraRat} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 12 }}>
        <Fld example={eg} flex={2} label={t('loans.extra.lump')} value={lump} onChangeText={setLump} keyboardType="decimal-pad" digits invalid={!!lump.trim() && !lumpRat} />
        <Fld example="12" flex={1} label={t('loans.extra.at')} value={at} onChangeText={setAt} keyboardType="number-pad" digits invalid={!!lump.trim() && !atN} />
      </View>
      <Row style={{ marginBottom: 12 }}>
        <Pill label={t('loans.extra.biweekly')} selected={biweekly} onPress={() => setBiweekly((v) => !v)} />
      </Row>
      {out && !out.ok ? <Refused code={out.code} /> : null}
      {w ? (
        <>
          <ResultLand resultKey={landed} skipOn={live} minHeight={190}>
            <View>
              <Line big label={t('loans.extra.saved')} value={m(w.interestSaved)} />
              <Line label={t('loans.extra.sooner')} value={span(w.monthsSaved, 'monthly')} />
              <Rule />
              <Line label={t('loans.extra.before')} value={m(w.base.totalInterest)} />
              <Line label={t('loans.extra.after')} value={m(w.changed.totalInterest)} />
              {w.changed.payoffDate ? <Line label={t('loans.payoff')} value={dateText(w.changed.payoffDate, lang)} /> : null}
            </View>
          </ResultLand>
          <Reason
            sums={[
              { name: t('loans.extra.saved'), sum: `${m(w.base.totalInterest)} − ${m(w.changed.totalInterest)} = ${m(w.interestSaved)}` },
              { name: t('loans.payments'), sum: `${w.base.periods} → ${w.changed.periods}` },
            ]}
            says={[
              w.monthsSaved > 0 || w.interestSaved > 0n
                ? t('loans.say.extraSaved', { saved: m(w.interestSaved), span: span(w.monthsSaved, 'monthly') })
                : t('loans.say.extraNothing'),
              t('loans.say.extraCounts', { before: w.base.periods, after: w.changed.periods }),
            ]}
          />
          {biweekly ? <Text variant="small" tone="soft" style={{ marginTop: 6 }}>{t('loans.extra.biweeklyNote')}</Text> : null}
        </>
      ) : null}
    </Card>
  );
}
