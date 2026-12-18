import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Rat } from '../../engine/rat';
import {
  RENT_BUY_DEFAULTS, RENT_BUY_FIELDS, RENT_BUY_NOTE_KEYS, rentVsBuy, toCents, type LoanErrorCode, type RentBuy, type RentBuyInput,
} from '../../engine/loans';
import type { NumberSyntax } from '../../engine/numberSyntax';
import { Card, Key, ResultLand, Row, Rule, ShareLink, Text, useTheme } from '../../ui';
import { useSettled } from '../../ui/Receipt';
import { TwoLines, Swatch } from './charts';
import { DIG, Fld, Line, LockedCard, NotYet, Notes, Reason, Refused, useAccess, useFormat, type Access } from './parts';
import { pctText, ratField, readNumber, readSigned, readWhole } from './plan';
import type { RentBuySeed } from './seeds';

type Id = (typeof RENT_BUY_FIELDS)[number]['id'];
type Vals = Record<Id, string>;

const SIGNED: readonly Id[] = ['homeGrowthPct', 'rentGrowthPct', 'investReturnPct'];
const COSTS: readonly Id[] = ['closingCostsPct', 'sellingCostsPct', 'propertyTaxPct', 'insurancePct', 'maintenancePct', 'rentersInsuranceYearly'];
/** Which fields an engine refusal is about, so they can be marked. */
const FIELDS_OF: Partial<Record<LoanErrorCode, readonly Id[]>> = {
  price: ['homePrice'], rent: ['monthlyRent'], horizon: ['years'], term: ['termYears'], down: ['downPaymentPct'],
  rate: ['mortgageRatePct'], costs: COSTS, growth: SIGNED,
};

/** Every field as the text a person would type: the example's price and rent, the usual numbers for the rest. */
function startValues(seed: RentBuySeed | undefined, syntax: NumberSyntax): Vals {
  const out = {} as Vals;
  for (const f of RENT_BUY_FIELDS) {
    if (f.id === 'homePrice') out[f.id] = seed?.homePrice ?? '400000';
    else if (f.id === 'monthlyRent') out[f.id] = seed?.monthlyRent ?? '2200';
    else {
      const v = RENT_BUY_DEFAULTS[f.id as keyof typeof RENT_BUY_DEFAULTS];
      out[f.id] = typeof v === 'number' ? String(v) : ratField(v, syntax);
    }
  }
  return out;
}

/** The typed fields as the engine's input; `bad` lists the ones that are not numbers. */
export function readInput(vals: Vals, syntax: NumberSyntax): { input: RentBuyInput | null; bad: Id[] } {
  const bad: Id[] = [];
  const o: Record<string, Rat | number> = {};
  for (const f of RENT_BUY_FIELDS) {
    const text = vals[f.id] ?? '';
    const v = f.unit === 'years' ? readWhole(text, syntax) : SIGNED.includes(f.id) ? readSigned(text, syntax) : readNumber(text, syntax);
    if (v === null) bad.push(f.id); else o[f.id] = v;
  }
  return { input: bad.length ? null : (o as unknown as RentBuyInput), bad };
}

const keyboardOf = (id: Id, unit: string) => (unit === 'years' ? 'number-pad' : SIGNED.includes(id) ? 'numbers-and-punctuation' : 'decimal-pad');

function Table({ rb }: { rb: RentBuy }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const { m } = useFormat();
  const cell = (text: string, flex: number, head?: boolean) => (
    <Text variant={head ? 'micro' : 'small'} tone={head ? 'soft' : 'ink'} numberOfLines={1} adjustsFontSizeToFit style={[{ flex, textAlign: head ? 'left' : 'right', paddingHorizontal: 2 }, head ? null : DIG]}>{text}</Text>
  );
  return (
    <View style={{ borderTopWidth: 1, borderColor: th.border, marginTop: 10 }}>
      <View style={{ flexDirection: 'row', paddingVertical: 6 }}>
        {cell(t('loans.table.year'), 0.8, true)}{cell(t('loans.rb.rentPaid'), 1.4, true)}{cell(t('loans.rb.ownPaid'), 1.4, true)}{cell(t('loans.rb.advantage'), 1.5, true)}
      </View>
      {rb.years.map((y) => (
        <View
          key={y.year}
          accessible
          accessibilityLabel={t('loans.rb.rowSay', { year: y.year, rent: m(y.rentPaid), own: m(y.ownerPaid), advantage: m(y.advantage) })}
          style={{ flexDirection: 'row', paddingVertical: 4, borderTopWidth: 1, borderColor: th.border }}
        >
          {cell(String(y.year), 0.8)}{cell(m(y.rentPaid), 1.4)}{cell(m(y.ownerPaid), 1.4)}{cell(m(y.advantage), 1.5)}
        </View>
      ))}
    </View>
  );
}

/**
 * Rent versus buy. Every assumption is a field, listed in one card, and each one can be changed. Pro opens them all; without
 * Pro the one free example (the "?" example 3) is shown with its numbers fixed, and the rest asks for Pro.
 */
export function RentBuyPanel({ seed }: { seed?: RentBuySeed }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const { syntax, m } = useFormat();
  const access: Access = useAccess();
  const example = access.rentBuy === 'example';
  const [vals, setVals] = useState<Vals>(() => startValues(seed, syntax));
  // the free example is always the example, whatever was typed before
  const shown = useMemo(() => (example ? startValues(undefined, syntax) : vals), [example, vals, syntax]);
  const set = (id: Id) => (text: string) => setVals((v) => ({ ...v, [id]: text }));

  const { input, bad } = useMemo(() => readInput(shown, syntax), [shown, syntax]);
  const out = useMemo(() => (input ? rentVsBuy(input) : null), [input]);
  const rb: RentBuy | null = out?.ok ? out.value : null;
  const last = rb ? rb.years[rb.years.length - 1] : null;
  const live = rb && last ? `${rb.breakEvenYear}|${m(last.advantage)}` : '';
  const landed = useSettled(live, 450);
  const refused = out && !out.ok ? (FIELDS_OF[out.code] ?? []) : [];

  if (access.rentBuy === 'locked') return <LockedCard title={t('loans.locked.rentbuy')} body={t('loans.locked.rentbuyBody')} />;

  const label = (id: Id) => t(RENT_BUY_FIELDS.find((f) => f.id === id)!.labelKey);
  const field = (id: Id) => {
    const f = RENT_BUY_FIELDS.find((x) => x.id === id)!;
    return (
      <Fld
        key={id}
        flex={1}
        example={f.unit === 'years' ? '10' : f.unit === 'money' ? m(100000n) : SIGNED.includes(id) ? '-2' : '3'}
        label={label(id)}
        value={shown[id]}
        onChangeText={set(id)}
        editable={!example}
        keyboardType={keyboardOf(id, f.unit)}
        digits
        invalid={bad.includes(id) || refused.includes(id)}
      />
    );
  };
  const rest = RENT_BUY_FIELDS.map((f) => f.id).filter((id) => id !== 'homePrice' && id !== 'monthlyRent');
  const pairs: Id[][] = [];
  for (let k = 0; k < rest.length; k += 2) pairs.push(rest.slice(k, k + 2));

  const years = input?.years ?? 0;
  // the headline follows the bottom line: buying can be ahead for a while and still lose by the end of the horizon
  const aheadWords = rb && last
    ? (rb.breakEvenYear !== null
      ? t('loans.rb.ahead', { year: rb.breakEvenYear })
      : rb.years.some((y) => y.advantage >= 0n) ? t('loans.rb.aheadThenBehind', { years }) : t('loans.rb.behind', { count: years }))
    : '';
  const upfrontPct = input ? pctText(input.downPaymentPct.add(input.closingCostsPct), syntax) : '';
  // the share card lists every assumption, so its note ("built from the assumptions listed here") is true on the card too
  const assumptionLines = input
    ? RENT_BUY_FIELDS.filter((f) => f.id !== 'years').map((f) => {
      const v = input[f.id];
      const value = typeof v === 'number' ? String(v) : f.unit === 'money' ? m(toCents(v)) : `${pctText(v, syntax)}%`;
      return { label: t(f.labelKey), value };
    })
    : [];

  return (
    <>
      {example ? <Text variant="micro" tone="soft" style={{ marginBottom: 6 }}>{t('loans.rb.example')}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 12 }}>{field('homePrice')}{field('monthlyRent')}</View>
      <Card fill={fill} style={{ padding: 16, marginBottom: 12 }}>
        <Text variant="bodyBold">{t('loans.rb.assumptions')}</Text>
        <Text variant="small" tone="soft" style={{ marginTop: 2, marginBottom: 10 }}>{t(example ? 'loans.rb.assumptionsLocked' : 'loans.rb.assumptionsHint')}</Text>
        {pairs.map((pair) => (
          <View key={pair[0]} style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 12 }}>
            {pair.map((id) => field(id))}
            {pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
          </View>
        ))}
        {!example ? (
          <Row>
            <View style={{ height: 44, minWidth: 200 }}>
              <Key label={t('loans.rb.reset')} onPress={() => setVals((v) => ({ ...startValues(undefined, syntax), homePrice: v.homePrice, monthlyRent: v.monthlyRent }))} style={{ margin: 0 }} />
            </View>
          </Row>
        ) : null}
      </Card>
      {out && !out.ok ? <Refused code={out.code} /> : null}
      {!out ? <NotYet typed /> : null}
      {rb && last && input ? (
        <>
          <ResultLand resultKey={landed} skipOn={live} minHeight={200}>
            <Card fill={fill} style={{ padding: 16 }}>
              <Text variant="h2" accessibilityLiveRegion="polite" style={{ marginBottom: 8 }}>{aheadWords}</Text>
              <Rule />
              <Line label={t('loans.rb.afterBuy', { count: years })} value={m(last.buyerWealth)} />
              <Line label={t('loans.rb.afterRent', { count: years })} value={m(last.renterWealth)} />
              <Line big label={t('loans.rb.difference')} value={m(last.advantage)} />
              <Text variant="small" tone="soft" style={{ marginTop: 6 }}>{last.advantage >= 0n ? t('loans.rb.buyingAhead') : t('loans.rb.rentingAhead')}</Text>
            </Card>
          </ResultLand>
          <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
            <ShareLink
              card={{
                tool: 'loans',
                title: t('loans.mode.rentbuy'),
                lines: [
                  { label: t('loans.rb.afterBuy', { count: years }), value: m(last.buyerWealth) },
                  { label: t('loans.rb.afterRent', { count: years }), value: m(last.renterWealth) },
                  rb.breakEvenYear !== null
                    ? { label: t('loans.rb.shareAhead'), value: t('loans.rb.shareYear', { year: rb.breakEvenYear }), big: true }
                    : { label: t('loans.rb.shareAhead'), value: t('loans.rb.shareNone', { count: years }), big: true },
                  ...assumptionLines,
                ],
                note: t('rentbuy.note.estimate'),
              }}
            />
          </View>
          <Text variant="bodyBold" style={{ marginTop: 14, marginBottom: 8 }}>{t('loans.rb.chart')}</Text>
          <TwoLines
            solid={rb.years.map((y) => Number(y.ownerPaid))}
            dashed={rb.years.map((y) => Number(y.rentPaid))}
            markYear={null}
            drawKey={landed}
            label={`${t('loans.rb.chart')}. ${aheadWords}`}
          />
          <Row style={{ marginTop: 8 }}>
            <Swatch kind="solid" text={t('loans.rb.lineBuy')} />
            <Swatch kind="dashed" text={t('loans.rb.lineRent')} />
          </Row>
          {years > 1 ? <Text variant="small" tone="soft">{t('loans.rb.span', { last: years })}</Text> : null}
          <Table rb={rb} />
          <Reason
            sums={[
              { name: t('loans.rb.work.upfront'), sum: `${m(toCents(input.homePrice))} × ${upfrontPct}% = ${m(rb.upfront)}` },
              { name: t('loans.rb.work.loan'), sum: `${m(toCents(input.homePrice))} − ${m(toCents(input.homePrice) - rb.loan)} = ${m(rb.loan)}` },
              { name: t('loans.rb.work.payment'), sum: `${m(rb.loan)}, ${ratField(input.mortgageRatePct, syntax)}%, ${input.termYears} → ${m(rb.monthlyPayment)}` },
              { name: t('loans.rb.work.year1'), sum: `${m(rb.years[0].rentPaid)} | ${m(rb.years[0].ownerPaid)}` },
              { name: t('loans.rb.difference'), sum: `${m(last.buyerWealth)} − ${m(last.renterWealth)} = ${m(last.advantage)}` },
            ]}
            says={[
              t('loans.rb.say.upfront', { upfront: m(rb.upfront), payment: m(rb.monthlyPayment) }),
              t('loans.rb.say.year1', { rent: m(rb.years[0].rentPaid), own: m(rb.years[0].ownerPaid) }),
              t('loans.rb.say.end', { count: years, buy: m(last.buyerWealth), rent: m(last.renterWealth) }),
              aheadWords,
            ]}
          />
          <Notes keys={RENT_BUY_NOTE_KEYS} />
        </>
      ) : null}
      {example ? <LockedCard title={t('loans.locked.rentbuyChange')} body={t('loans.locked.rentbuyChangeBody')} /> : null}
    </>
  );
}
