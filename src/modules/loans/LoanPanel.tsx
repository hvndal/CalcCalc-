import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Rat } from '../../engine/rat';
import { amortize, LOAN_NOTE_KEYS } from '../../engine/loans';
import { shotStr } from '../../shot/params';
import { Card, DragBar, Pill, ResultLand, Row, Rule, ShareLink, useTheme } from '../../ui';
import { useSettled } from '../../ui/Receipt';
import { Schedule } from './Schedule';
import { WhatIf } from './WhatIf';
import { Fld, Line, NotYet, Notes, Reason, Refused, useAccess, useFormat, useSpan, useToday } from './parts';
import { dateText, firstPaymentAfter, pctText, readNumber, termMonths, type TermUnit } from './plan';
import type { LoanSeed } from './seeds';

/** A loan: the payment, what it costs in all, how it is worked out, and (Pro) the table and what extra payments save. */
export function LoanPanel({ seed }: { seed?: LoanSeed }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const { syntax, m, lang } = useFormat();
  const span = useSpan();
  const access = useAccess();
  const today = useToday();
  const first = useMemo(() => firstPaymentAfter(today), [today]);
  const [amount, setAmount] = useState(seed?.amount ?? shotStr('amount', '20000'));
  const [rate, setRate] = useState(seed?.rate ?? shotStr('rate', '7'));
  const [term, setTerm] = useState(seed?.term ?? shotStr('term', '5'));
  const [unit, setUnit] = useState<TermUnit>(seed?.unit ?? 'years');

  // keyed on the typed text, so a re-render that changes nothing does not rebuild the loan (or the table under it)
  const { P, r, n, loan } = useMemo(() => {
    const P = readNumber(amount, syntax);
    const r = readNumber(rate, syntax);
    const n = termMonths(term, unit, syntax);
    return { P, r, n, loan: P && r && n !== null ? { principal: P, annualRatePct: r, termMonths: n, firstPayment: first } : null };
  }, [amount, rate, term, unit, syntax, first]);
  const out = useMemo(() => (loan ? amortize(loan) : null), [loan]);
  const am = out?.ok ? out.value : null;
  const s = am?.summary;
  const live = s ? `${m(s.payment)}|${m(s.totalInterest)}` : '';
  const landed = useSettled(live, 450);
  const egMoney = m(2000000n);

  const sums = s ? (() => {
    const rm = s.ratePerPeriod.mul(Rat.of(100));
    const rmText = pctText(rm, syntax);
    const same = s.lastPayment === s.payment;
    return [
      { name: t('loans.work.rate'), sum: `${rate.trim()}% ÷ 12 = ${rmText}%` },
      { name: t('loans.payments'), sum: unit === 'years' ? `${term.trim()} × 12 = ${s.periods}` : `${s.periods}` },
      {
        name: t('loans.payment'),
        sum: s.ratePerPeriod.sign() === 0
          ? `${m(s.principal)} ÷ ${s.periods} = ${m(s.payment)}`
          : `${m(s.principal)} × r × (1 + r)^${s.periods} ÷ ((1 + r)^${s.periods} − 1) = ${m(s.payment)}`,
      },
      {
        name: t('loans.totalPaid'),
        sum: same ? `${m(s.payment)} × ${s.periods} = ${m(s.totalPaid)}` : `${m(s.payment)} × ${s.periods - 1} + ${m(s.lastPayment)} = ${m(s.totalPaid)}`,
      },
      { name: t('loans.totalInterest'), sum: `${m(s.totalPaid)} − ${m(s.principal)} = ${m(s.totalInterest)}` },
    ];
  })() : [];

  return (
    <>
      <Fld example={egMoney} label={t('loans.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" digits invalid={!!amount.trim() && !P} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 12 }}>
        <Fld example="6.5" flex={1} label={t('loans.rate')} value={rate} onChangeText={setRate} keyboardType="decimal-pad" digits invalid={!!rate.trim() && !r} />
        <Fld example="5" flex={1} label={t('loans.term')} value={term} onChangeText={setTerm} keyboardType="decimal-pad" digits invalid={!!term.trim() && n === null} />
      </View>
      <DragBar label={t('loans.rate')} value={Math.min(20, Math.max(0, r ? r.toNumber() : 0))} min={0} max={20} step={0.25} tickEvery={5} format={(v) => `${v}%`} onChange={(v) => setRate(String(v))} />
      <Row style={{ marginBottom: 12 }}>
        <Pill label={t('loans.unit.years')} selected={unit === 'years'} onPress={() => setUnit('years')} />
        <Pill label={t('loans.unit.months')} selected={unit === 'months'} onPress={() => setUnit('months')} />
      </Row>
      {out && !out.ok ? <Refused code={out.code} /> : null}
      {!out ? <NotYet typed={!!(amount.trim() || rate.trim() || term.trim())} /> : null}
      {am && s ? (
        <>
          <ResultLand resultKey={landed} skipOn={live} minHeight={190}>
            <Card fill={fill} style={{ padding: 16 }}>
              <Line big label={t('loans.payment')} value={m(s.payment)} />
              <Rule />
              <Line label={t('loans.totalInterest')} value={m(s.totalInterest)} />
              <Line label={t('loans.totalPaid')} value={m(s.totalPaid)} />
              <Line label={t('loans.payments')} value={`${s.periods}`} />
              {s.payoffDate ? <Line label={t('loans.payoff')} value={dateText(s.payoffDate, lang)} /> : null}
            </Card>
          </ResultLand>
          <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
            <ShareLink
              card={{
                tool: 'loans',
                title: t('loans.mode.loan'),
                lines: [
                  { label: t('loans.amount'), value: m(s.principal) },
                  { label: t('loans.rate'), value: `${rate.trim()}%` },
                  { label: t('loans.term'), value: span(s.periods, 'monthly') },
                  { label: t('loans.totalInterest'), value: m(s.totalInterest) },
                  { label: t('loans.payment'), value: m(s.payment), big: true },
                ],
                note: t('loans.note.estimateIncomeTax'),
              }}
            />
          </View>
          <Reason
            sums={sums}
            says={[
              t('loans.say.payment', { payment: m(s.payment), count: s.periods }),
              t('loans.say.rate', { rate: pctText(s.ratePerPeriod.mul(Rat.of(100)), syntax) }),
              t('loans.say.interest', { interest: m(s.totalInterest), total: m(s.totalPaid) }),
              ...(s.payoffDate ? [t('loans.say.payoff', { date: dateText(s.payoffDate, lang) })] : []),
            ]}
          />
          <Notes keys={LOAN_NOTE_KEYS} />
          <Schedule am={am} access={access} drawKey={landed} />
          {loan ? <WhatIf loan={loan} access={access} /> : null}
        </>
      ) : null}
    </>
  );
}
