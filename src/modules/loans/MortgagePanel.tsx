import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Rat } from '../../engine/rat';
import { MORTGAGE_NOTE_KEYS, amortize, mortgage, type Mortgage, type MortgageInput } from '../../engine/loans';
import { shotStr } from '../../shot/params';
import { Card, DragBar, Pill, ResultLand, Row, Rule, ShareLink, Text, useTheme } from '../../ui';
import { useSettled } from '../../ui/Receipt';
import { Schedule } from './Schedule';
import { WhatIf } from './WhatIf';
import { Fld, Line, NotYet, Notes, Reason, Refused, useAccess, useFormat, useSpan, useToday } from './parts';
import { dateText, firstPaymentAfter, pctText, readNumber, termMonths } from './plan';
import type { MortgageSeed } from './seeds';

/**
 * A mortgage: price, down payment (a percent or an amount), rate and term, plus the monthly costs that come with a home
 * (tax, insurance, HOA, mortgage insurance), each blank for none. The answer is the whole monthly bill with its parts.
 */
export function MortgagePanel({ seed }: { seed?: MortgageSeed }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const { syntax, m, lang } = useFormat();
  const span = useSpan();
  const access = useAccess();
  const today = useToday();
  const first = useMemo(() => firstPaymentAfter(today), [today]);
  const [price, setPrice] = useState(seed?.price ?? shotStr('price', '400000'));
  const [down, setDown] = useState(seed?.down ?? shotStr('down', '20'));
  const [kind, setKind] = useState<'percent' | 'amount'>(seed?.downKind ?? 'percent');
  const [rate, setRate] = useState(seed?.rate ?? shotStr('rate', '6.5'));
  const [years, setYears] = useState(seed?.years ?? shotStr('years', '30'));
  const [tax, setTax] = useState('');
  const [ins, setIns] = useState('');
  const [hoa, setHoa] = useState('');
  const [pmi, setPmi] = useState('');

  const parsed = useMemo(() => {
    const opt = (text: string) => (text.trim() ? readNumber(text, syntax) : undefined); // undefined = left blank; null = unreadable
    const p = readNumber(price, syntax);
    const d = readNumber(down, syntax);
    const rt = readNumber(rate, syntax);
    const n = termMonths(years, 'years', syntax);
    const o = { tax: opt(tax), ins: opt(ins), hoa: opt(hoa), pmi: opt(pmi) };
    const unreadable = o.tax === null || o.ins === null || o.hoa === null || o.pmi === null;
    const input: MortgageInput | null = p && d && rt && n !== null && !unreadable
      ? {
        price: p, down: { kind, value: d }, annualRatePct: rt, termMonths: n,
        propertyTaxYearly: o.tax ?? undefined, insuranceYearly: o.ins ?? undefined, hoaMonthly: o.hoa ?? undefined, pmiPct: o.pmi ?? undefined,
        firstPayment: first,
      }
      : null;
    return { p, d, rt, n, o, input };
  }, [price, down, kind, rate, years, tax, ins, hoa, pmi, syntax, first]);
  const { p, d, rt, n, o, input } = parsed;
  const out = useMemo(() => (input ? mortgage(input) : null), [input]);
  const mg: Mortgage | null = out?.ok ? out.value : null;
  const am = useMemo(() => {
    if (!mg) return null;
    const a = amortize(mg.loanInput);
    return a.ok ? a.value : null;
  }, [mg]);
  const live = mg ? `${m(mg.monthlyTotal)}|${m(mg.summary.totalInterest)}` : '';
  const landed = useSettled(live, 450);
  const eg = m(40000000n);
  const downShown = mg ? (kind === 'percent' ? `${down.trim()}%` : m(mg.down)) : '';

  const parts = mg
    ? [
      { label: t('loans.m.pi'), value: mg.principalAndInterest, always: true },
      { label: t('loans.m.tax'), value: mg.monthlyTax },
      { label: t('loans.m.insurance'), value: mg.monthlyInsurance },
      { label: t('loans.m.hoa'), value: mg.monthlyHoa },
      { label: t('loans.m.pmi'), value: mg.monthlyPmi },
    ].filter((x) => x.always || x.value > 0n)
    : [];

  return (
    <>
      <Fld example={eg} label={t('loans.m.price')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" digits invalid={!!price.trim() && !p} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 12 }}>
        <Fld example={kind === 'percent' ? '20' : m(8000000n)} flex={1} label={t(kind === 'percent' ? 'loans.m.downPct' : 'loans.m.downAmount')} value={down} onChangeText={setDown} keyboardType="decimal-pad" digits invalid={!!down.trim() && !d} />
        <Fld example="6.5" flex={1} label={t('loans.rate')} value={rate} onChangeText={setRate} keyboardType="decimal-pad" digits invalid={!!rate.trim() && !rt} />
      </View>
      <DragBar label={t('loans.rate')} value={Math.min(20, Math.max(0, rt ? rt.toNumber() : 0))} min={0} max={20} step={0.25} tickEvery={5} format={(v) => `${v}%`} onChange={(v) => setRate(String(v))} />
      <Row style={{ marginBottom: 12 }}>
        <Pill label={t('loans.m.asPercent')} selected={kind === 'percent'} onPress={() => setKind('percent')} />
        <Pill label={t('loans.m.asAmount')} selected={kind === 'amount'} onPress={() => setKind('amount')} />
      </Row>
      <Fld example="30" label={t('loans.m.years')} value={years} onChangeText={setYears} keyboardType="decimal-pad" digits invalid={!!years.trim() && n === null} />
      <Text variant="small" tone="soft" style={{ marginBottom: 6 }}>{t('loans.m.costsHint')}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 12 }}>
        <Fld example={m(480000n)} flex={1} label={t('loans.m.taxYear')} value={tax} onChangeText={setTax} keyboardType="decimal-pad" digits invalid={o.tax === null} />
        <Fld example={m(180000n)} flex={1} label={t('loans.m.insuranceYear')} value={ins} onChangeText={setIns} keyboardType="decimal-pad" digits invalid={o.ins === null} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 12 }}>
        <Fld example={m(15000n)} flex={1} label={t('loans.m.hoaMonth')} value={hoa} onChangeText={setHoa} keyboardType="decimal-pad" digits invalid={o.hoa === null} />
        <Fld example="0.5" flex={1} label={t('loans.m.pmiPct')} value={pmi} onChangeText={setPmi} keyboardType="decimal-pad" digits invalid={o.pmi === null} />
      </View>
      {out && !out.ok ? <Refused code={out.code} /> : null}
      {!out ? <NotYet typed={!!(price.trim() || down.trim() || rate.trim() || years.trim())} /> : null}
      {mg ? (
        <>
          <ResultLand resultKey={landed} skipOn={live} minHeight={230}>
            <Card fill={fill} style={{ padding: 16 }}>
              <Line big label={t('loans.m.monthly')} value={m(mg.monthlyTotal)} />
              <Rule />
              {parts.map((x) => <Line key={x.label} label={x.label} value={m(x.value)} />)}
              <Rule />
              <Line label={t('loans.m.loan')} value={m(mg.loan)} />
              <Line label={t('loans.totalInterest')} value={m(mg.summary.totalInterest)} />
              {mg.summary.payoffDate ? <Line label={t('loans.payoff')} value={dateText(mg.summary.payoffDate, lang)} /> : null}
            </Card>
          </ResultLand>
          {mg.monthlyPmi > 0n && mg.pmiEndsAfterPayment !== null ? (
            <Text variant="small" tone="soft" style={{ marginTop: 8 }}>
              {t('loans.m.pmiEndsAssumed', {
                n: mg.pmiEndsAfterPayment,
                span: span(mg.pmiEndsAfterPayment, 'monthly'),
                after: m(mg.monthlyTotalAfterPmi),
              })}
            </Text>
          ) : null}
          <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
            <ShareLink
              card={{
                tool: 'loans',
                title: t('loans.mode.mortgage'),
                lines: [
                  { label: t('loans.m.price'), value: m(mg.price) },
                  { label: t('loans.m.down'), value: downShown },
                  { label: t('loans.rate'), value: `${rate.trim()}%` },
                  { label: t('loans.m.pi'), value: m(mg.principalAndInterest) },
                  { label: t('loans.m.monthly'), value: m(mg.monthlyTotal), big: true },
                ],
                note: t('loans.note.estimateIncomeTax'),
              }}
            />
          </View>
          <Reason
            sums={[
              { name: t('loans.m.down'), sum: kind === 'percent' ? `${m(mg.price)} × ${down.trim()}% = ${m(mg.down)}` : m(mg.down) },
              { name: t('loans.m.loan'), sum: `${m(mg.price)} − ${m(mg.down)} = ${m(mg.loan)}` },
              {
                name: t('loans.m.pi'),
                sum: mg.summary.ratePerPeriod.sign() === 0
                  ? `${m(mg.loan)} ÷ ${mg.summary.periods} = ${m(mg.principalAndInterest)}`
                  : `${m(mg.loan)} × r × (1 + r)^${mg.summary.periods} ÷ ((1 + r)^${mg.summary.periods} − 1) = ${m(mg.principalAndInterest)}`,
              },
              { name: t('loans.work.rate'), sum: `${rate.trim()}% ÷ 12 = ${pctText(mg.summary.ratePerPeriod.mul(Rat.of(100)), syntax)}%` },
              { name: t('loans.m.monthly'), sum: `${parts.map((x) => m(x.value)).join(' + ')} = ${m(mg.monthlyTotal)}` },
            ]}
            says={[
              t('loans.m.say.total', { total: m(mg.monthlyTotal), pi: m(mg.principalAndInterest) }),
              t('loans.m.say.loan', { price: m(mg.price), down: downShown, loan: m(mg.loan) }),
              t('loans.m.say.length', { span: span(mg.summary.periods, 'monthly') }),
            ]}
          />
          <Notes keys={MORTGAGE_NOTE_KEYS} />
          {am ? <Schedule am={am} access={access} drawKey={landed} /> : null}
          <WhatIf loan={mg.loanInput} access={access} />
        </>
      ) : null}
    </>
  );
}
