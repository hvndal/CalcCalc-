import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Rat } from '../src/engine/rat';
import { clampPct, discount, tipSplit } from '../src/engine/money';
import { adjustByPercent, percentChangeBetween, percentOfAmount, savings, whatPercent } from '../src/engine/percent';
import { formatRatDecimal } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { formatMoney, parseAmount, unevenShares } from '../src/features/money';
import { useSettings } from '../src/state/settings';
import { useMode } from '../src/features/mode';
import { i18n } from '../src/i18n';
import { shotEnum, shotNum, shotStr } from '../src/shot/params';
import { clearPendingMoneyTarget, peekPendingMoneyTarget } from '../src/modules/pending';
import type { ModuleExample } from '../src/modules/examples';
import { Card, DragBar, Enter, Field, Pill, ResultLand, Row, Rule, Screen, ShareLink, Stepper, Text, useTheme, withTool } from '../src/ui';
import { CoinSlot, Receipt, useSettled } from '../src/ui/Receipt';
import { Notes, Notice } from '../src/modules/everyday/kit';
import { isExactWithin, shownNumber, shownPercent } from '../src/modules/everyday/format';
import { adjustSums, changeSums, moneyWorkingFmt, percentOfSums, plainFmt, savingsSums, whatPercentSums, type Sum } from '../src/modules/everyday/percentView';

const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;
const TIPS = ['10', '15', '18', '20'];

/** What the three "?" examples fill in, in the order of modules.money.ex1..3 in the locale file. */
type SplitSeed = { mode: 'split'; bill: string; tip: string; people: number; up: boolean };
type DiscountSeed = { mode: 'discount'; price: string; off: string; tax: string };
const EXAMPLES: readonly (SplitSeed | DiscountSeed)[] = [
  { mode: 'split', bill: '86.40', tip: '18', people: 3, up: false },
  { mode: 'split', bill: '120', tip: '20', people: 4, up: true },
  { mode: 'discount', price: '49.99', off: '25', tax: '8' },
];

function Line({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: 4 }}>
      <Text variant={big ? 'bodyBold' : 'body'}>{label}</Text>
      <Text variant={big ? 'digits' : 'bodyBold'} style={DIG}>{value}</Text>
    </View>
  );
}

/**
 * How the answer was reached, under the result. Study: each line as a sum, with its name, printed as a receipt.
 * Calm: the same thing as short sentences, one thought per line, printed the same way. Everyday: one plain sentence
 * that says where the first number came from, so the answer is never a bare number.
 */
function Reason({ sums, says }: { sums: readonly { name: string; sum: string }[]; says: readonly string[] }) {
  const { t } = useTranslation();
  const { space, calm } = useMode();
  if (calm) return <Receipt style={{ marginTop: 10 }} title={t('money.inWords')} lines={says.map((text) => ({ text }))} />;
  if (space === 'study') return <Receipt style={{ marginTop: 10 }} title={t('money.working')} lines={sums.map((x) => ({ name: x.name, text: x.sum }))} />;
  // everyday: the second sentence is the one that explains the percentage (the tip, or the discount)
  const line = says[1] ?? says[0];
  return line ? <Text variant="small" tone="soft" style={{ marginTop: 10 }}>{line}</Text> : null;
}

/**
 * A field that also says in words why it is not accepted (the border alone does not say, and colour alone is not enough).
 * Calm gives the same words without the danger colour.
 */
function Fld({ example, ...field }: React.ComponentProps<typeof Field> & { example: string }) {
  const { t } = useTranslation();
  const { calm } = useMode();
  const flex = field.flex;
  return (
    <View style={{ flex }}>
      <Field {...field} flex={undefined} />
      {field.invalid ? (
        <Text
          variant="small"
          tone={calm ? 'soft' : 'danger'}
          accessibilityLiveRegion="polite"
          style={{ marginTop: -8, marginBottom: 10 }}
        >
          {t(calm ? 'money.reasonCalm' : 'money.reason', { field: field.label, example })}
        </Text>
      ) : null}
    </View>
  );
}

/** Nothing typed yet is a hint; something that does not read as a number is said plainly, and without red when calm is on. */
function NotYet({ typed }: { typed: boolean }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const { calm } = useMode();
  return (
    <Card fill={fill} style={{ padding: 16 }}>
      <Text variant="body" tone={typed && !calm ? 'danger' : 'soft'}>{typed ? t(calm ? 'money.badCalm' : 'money.bad') : t('money.error')}</Text>
    </Card>
  );
}

function Split({ seed }: { seed?: SplitSeed }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  const [bill, setBill] = useState(seed?.bill ?? shotStr('bill', '86.40'));
  const [tipText, setTipText] = useState(seed?.tip ?? shotStr('tip', '18'));
  const [people, setPeople] = useState(seed?.people ?? shotNum('people', 3));
  const [up, setUp] = useState(seed?.up ?? false);

  const b = parseAmount(bill, syntax);
  const pct = parseAmount(tipText, syntax);
  const out = useMemo(() => (b && pct ? tipSplit({ bill: b, tipPct: pct, people, roundTotalUp: up }) : null), [b, pct, people, up]);
  const m = (r: Rat) => formatMoney(r, syntax);
  const uneven = out ? unevenShares(out.shares) : null;
  const eg = m(Rat.of(1250, 100));
  // the result lands once the typing pauses, not on every keystroke; the numbers themselves are always live
  const live = out ? `${m(out.total)}|${m(out.shares[0])}|${people}` : '';
  const landed = useSettled(live, 450);

  return (
    <>
      <Fld example={eg} label={t('money.bill')} value={bill} onChangeText={setBill} keyboardType="decimal-pad" digits invalid={!!bill.trim() && !b} />
      <Fld example="18" label={t('money.tipPct')} value={tipText} onChangeText={setTipText} keyboardType="decimal-pad" digits invalid={!!tipText.trim() && !pct} />
      <Row style={{ marginBottom: 12 }}>
        {TIPS.map((p) => (
          <Pill key={p} label={`${p}%`} selected={tipText.trim() === p} onPress={() => setTipText(p)} />
        ))}
        <Pill label={t('money.roundUp')} selected={up} onPress={() => setUp((v) => !v)} />
      </Row>
      <DragBar label={t('money.tipPct')} value={Math.min(40, Math.max(0, pct ? pct.toNumber() : 0))} min={0} max={40} tickEvery={10} format={(v) => `${v}%`} onChange={(v) => setTipText(String(v))} />
      <View style={{ flexDirection: 'row', marginBottom: 12 }}>
        <Stepper label={t('money.people')} value={people} onChange={setPeople} />
      </View>
      {out ? (
        <>
          <ResultLand resultKey={landed} skipOn={live} minHeight={150}>
            <Card fill={fill} style={{ padding: 16 }}>
              <Line label={t('money.tip')} value={m(out.tip)} />
              <Line label={t('money.total')} value={m(out.total)} />
              <Rule />
              <Line big label={t('money.each')} value={m(out.shares[0])} />
              {uneven ? (
                <Text variant="small" tone="soft">{t('money.uneven', { count: uneven.loCount, amount: m(uneven.lo) })}</Text>
              ) : null}
              <CoinSlot people={people} />
            </Card>
          </ResultLand>
          <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
            <ShareLink
              card={{
                tool: 'money',
                title: t('money.split'),
                lines: [
                  { label: t('money.bill'), value: m(b!) },
                  { label: `${t('money.tip')} ${tipText.trim()}%`, value: m(out.tip) },
                  { label: t('money.total'), value: m(out.total) },
                  { label: `${t('money.each')} (×${people})`, value: m(out.shares[0]), big: true },
                ],
                // shares that differ by a cent: the card must say so, or "each × people" would not add up to the total
                note: uneven ? t('money.uneven', { count: uneven.loCount, amount: m(uneven.lo) }) : undefined,
              }}
            />
          </View>
          <Reason
            sums={[
              { name: t('money.tip'), sum: `${m(b!)} × ${tipText.trim()}% = ${m(out.tip)}` },
              { name: t('money.total'), sum: `${m(b!)} + ${m(out.tip)} = ${m(out.total)}` },
              { name: t('money.each'), sum: `${m(out.total)} ÷ ${people} = ${m(out.shares[0])}` },
            ]}
            says={[
              t('money.say.bill', { bill: m(b!) }),
              t('money.say.tip', { pct: tipText.trim(), tip: m(out.tip) }),
              t('money.say.total', { total: m(out.total) }),
              t('money.say.each', { count: people, each: m(out.shares[0]) }),
            ]}
          />
        </>
      ) : <NotYet typed={!!(bill.trim() || tipText.trim())} />}
    </>
  );
}

function Discount({ seed }: { seed?: DiscountSeed }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  const [price, setPrice] = useState(seed?.price ?? shotStr('price', '49.99'));
  const [off, setOff] = useState(seed?.off ?? shotStr('off', '25'));
  const [tax, setTax] = useState(seed?.tax ?? shotStr('tax', '8'));

  const p = parseAmount(price, syntax);
  const d = parseAmount(off, syntax);
  const x = tax.trim() ? parseAmount(tax, syntax) : Rat.ZERO;
  const out = useMemo(() => (p && d && x ? discount(p, d, x) : null), [p, d, x]);
  const m = (r: Rat) => formatMoney(r, syntax);
  // The percentage the working lines print: what was typed, unless the engine clamps it (to 0..100), then the value used.
  const offShown = d && !clampPct(d).eq(d) ? formatRatDecimal(clampPct(d), 0, syntax) : off.trim();
  const eg = m(Rat.of(1250, 100));
  const live = out ? `${m(out.final)}|${m(out.saved)}` : '';
  const landed = useSettled(live, 450);

  return (
    <>
      <Fld example={eg} label={t('money.price')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" digits invalid={!!price.trim() && !p} />
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Fld example="25" flex={1} label={t('money.discountPct')} value={off} onChangeText={setOff} keyboardType="decimal-pad" digits invalid={!!off.trim() && !d} />
        <Fld example="8" flex={1} label={t('money.taxPct')} value={tax} onChangeText={setTax} keyboardType="decimal-pad" digits invalid={!!tax.trim() && !x} />
      </View>
      <DragBar label={t('money.discountPct')} value={Math.min(90, Math.max(0, d ? d.toNumber() : 0))} min={0} max={90} step={5} tickEvery={25} format={(v) => `${v}%`} onChange={(v) => setOff(String(v))} />
      {out ? (
        <>
          <ResultLand resultKey={landed} skipOn={live} minHeight={130}>
            <Card fill={fill} style={{ padding: 16 }}>
              <Line label={t('money.saved')} value={m(out.saved)} />
              <Line label={t('money.after')} value={m(out.discounted)} />
              <Rule />
              <Line big label={t('money.final')} value={m(out.final)} />
            </Card>
          </ResultLand>
          <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
            <ShareLink
              card={{
                tool: 'money',
                title: t('money.discount'),
                lines: [
                  { label: t('money.price'), value: m(p!) },
                  { label: `${t('money.saved')} (${offShown}%)`, value: m(out.saved) },
                  { label: t('money.after'), value: m(out.discounted) },
                  { label: t('money.final'), value: m(out.final), big: true },
                ],
              }}
            />
          </View>
          <Reason
            sums={[
              { name: t('money.saved'), sum: `${m(p!)} × ${offShown}% = ${m(out.saved)}` },
              { name: t('money.after'), sum: `${m(p!)} − ${m(out.saved)} = ${m(out.discounted)}` },
              ...(tax.trim() && x && x.sign() !== 0 ? [{ name: t('money.final'), sum: `${m(out.discounted)} + ${tax.trim()}% = ${m(out.final)}` }] : []),
            ]}
            says={[
              t('money.say.price', { price: m(p!) }),
              t('money.say.off', { pct: offShown, saved: m(out.saved) }),
              t('money.say.after', { after: m(out.discounted) }),
              ...(tax.trim() && x && x.sign() !== 0 ? [t('money.say.tax', { pct: tax.trim(), final: m(out.final) })] : []),
            ]}
          />
        </>
      ) : <NotYet typed={!!(price.trim() || off.trim())} />}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// percentages and savings (the "percent" and "save" modes)

type PctKind = 'of' | 'what' | 'change' | 'adjust';
const PCT_KINDS = ['of', 'what', 'change', 'adjust'] as const;

/** A percentage result: the answer big, a few lines under it, share, the working, and the note. Numbers stay exact; see percentView. */
function PctOut({ title, big, rows, sums, says, share, notes }: {
  title: string;
  big: { label: string; value: string };
  rows?: readonly { label: string; value: string }[];
  sums: readonly Sum[];
  says: readonly string[];
  share: readonly { label: string; value: string }[];
  notes: readonly string[];
}) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const live = `${big.value}|${rows?.map((r) => r.value).join('|') ?? ''}`;
  const landed = useSettled(live, 450);
  return (
    <>
      <ResultLand resultKey={landed} skipOn={live} minHeight={110 + (rows?.length ?? 0) * 30}>
        <Card fill={fill} style={{ padding: 16 }}>
          {rows?.map((r) => <Line key={r.label} label={r.label} value={r.value} />)}
          {rows?.length ? <Rule /> : null}
          <Line big label={big.label} value={big.value} />
        </Card>
      </ResultLand>
      <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
        <ShareLink card={{ tool: 'money', title, lines: [...share, { label: big.label, value: big.value, big: true }] }} />
      </View>
      <Reason sums={sums.map((x) => ({ name: t(x.nameKey), sum: x.sum }))} says={says} />
      <Notes lines={notes} />
    </>
  );
}

function useSyntax() {
  const lang = useSettings((s) => s.language) ?? i18n.language;
  return useMemo(() => resolveNumberSyntax(lang), [lang]);
}

function PercentOf() {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [pct, setPct] = useState(shotStr('pct1', '18'));
  const [base, setBase] = useState(shotStr('base1', '240'));
  const p = parseAmount(pct, syntax);
  const x = parseAmount(base, syntax);
  const res = p && x ? percentOfAmount(p, x) : null;
  const n = plainFmt(syntax);
  return (
    <>
      <Fld example="18" label={t('money.pct.percent')} value={pct} onChangeText={setPct} keyboardType="decimal-pad" digits invalid={!!pct.trim() && !p} />
      <DragBar label={t('money.pct.percent')} value={Math.min(100, Math.max(0, p ? p.toNumber() : 0))} min={0} max={100} tickEvery={25} format={(v) => `${v}%`} onChange={(v) => setPct(String(v))} />
      <Fld example="240" label={t('money.pct.ofNumber')} value={base} onChangeText={setBase} keyboardType="decimal-pad" digits invalid={!!base.trim() && !x} />
      {res && p && x ? (
        <PctOut
          title={t('money.pct.of')}
          big={{ label: t('money.pct.result'), value: shownNumber(res, syntax) }}
          rows={isExactWithin(res, 2) ? undefined : [{ label: t('money.pct.toCent'), value: formatMoney(res, syntax) }]}
          sums={percentOfSums(p, x, res, n)}
          says={[t('money.pct.say.means', { pct: n(p) }), t('money.pct.say.of', { pct: n(p), base: n(x), result: shownNumber(res, syntax) })]}
          share={[{ label: t('money.pct.percent'), value: `${n(p)}%` }, { label: t('money.pct.ofNumber'), value: n(x) }]}
          notes={[t('money.pct.note')]}
        />
      ) : <Notice text={pct.trim() || base.trim() ? t('money.bad') : t('money.pct.hint')} problem={!!(pct.trim() || base.trim())} />}
    </>
  );
}

function WhatPercent() {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [part, setPart] = useState(shotStr('part', '45'));
  const [whole, setWhole] = useState(shotStr('whole', '60'));
  const a = parseAmount(part, syntax);
  const b = parseAmount(whole, syntax);
  const res = a && b ? whatPercent(a, b) : null;
  const n = plainFmt(syntax);
  return (
    <>
      <Fld example="45" label={t('money.pct.part')} value={part} onChangeText={setPart} keyboardType="decimal-pad" digits invalid={!!part.trim() && !a} />
      <Fld example="60" label={t('money.pct.whole')} value={whole} onChangeText={setWhole} keyboardType="decimal-pad" digits invalid={!!whole.trim() && !b} />
      {res && !res.ok ? <Notice text={t('money.pct.errZero')} problem /> : res && res.ok && a && b ? (
        <PctOut
          title={t('money.pct.what')}
          big={{ label: t('money.pct.percent'), value: shownPercent(res.value.percent, syntax) }}
          rows={res.value.ratio.isInt() ? undefined : [{ label: t('money.pct.asFraction'), value: res.value.ratio.toString() }]}
          sums={whatPercentSums(a, b, res.value.ratio, res.value.percent, n, syntax)}
          says={[t('money.pct.say.share', { part: n(a), whole: n(b) }), t('money.pct.say.what', { part: n(a), whole: n(b), percent: shownPercent(res.value.percent, syntax) })]}
          share={[{ label: t('money.pct.part'), value: n(a) }, { label: t('money.pct.whole'), value: n(b) }]}
          notes={[t('money.pct.note')]}
        />
      ) : <Notice text={part.trim() || whole.trim() ? t('money.bad') : t('money.pct.hint')} problem={!!(part.trim() || whole.trim())} />}
    </>
  );
}

function PercentChange() {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [from, setFrom] = useState(shotStr('from', '80'));
  const [to, setTo] = useState(shotStr('to', '100'));
  const a = parseAmount(from, syntax);
  const b = parseAmount(to, syntax);
  const res = a && b ? percentChangeBetween(a, b) : null;
  const n = plainFmt(syntax);
  return (
    <>
      <Fld example="80" label={t('money.pct.from')} value={from} onChangeText={setFrom} keyboardType="decimal-pad" digits invalid={!!from.trim() && !a} />
      <Fld example="100" label={t('money.pct.to')} value={to} onChangeText={setTo} keyboardType="decimal-pad" digits invalid={!!to.trim() && !b} />
      {res && !res.ok ? <Notice text={t('money.pct.errZeroFrom')} problem /> : res && res.ok && a && b ? (
        <PctOut
          title={t('money.pct.change')}
          big={{ label: t(`money.pct.dir.${res.value.direction}`), value: `${res.value.direction === 'up' ? '+' : ''}${shownPercent(res.value.percent, syntax)}` }}
          rows={[{ label: t('money.pct.difference'), value: n(res.value.change) }]}
          sums={changeSums(a, b, res.value, n, syntax)}
          says={[
            t('money.pct.say.start', { from: n(a), to: n(b) }),
            t(`money.pct.say.${res.value.direction}`, { change: n(res.value.change.abs()), from: n(a), percent: shownPercent(res.value.percent.abs(), syntax) }),
          ]}
          share={[{ label: t('money.pct.from'), value: n(a) }, { label: t('money.pct.to'), value: n(b) }]}
          notes={[t('money.pct.note'), t('money.pct.noteChange')]}
        />
      ) : <Notice text={from.trim() || to.trim() ? t('money.bad') : t('money.pct.hint')} problem={!!(from.trim() || to.trim())} />}
    </>
  );
}

function AdjustPercent() {
  const { t } = useTranslation();
  const syntax = useSyntax();
  const [base, setBase] = useState(shotStr('base2', '49.99'));
  const [pct, setPct] = useState(shotStr('pct2', '8'));
  const [minus, setMinus] = useState(false);
  const b = parseAmount(base, syntax);
  const p = parseAmount(pct, syntax);
  const dir = minus ? 'subtract' : 'add';
  const res = b && p ? adjustByPercent(b, p, dir) : null;
  const n = plainFmt(syntax);
  return (
    <>
      <Fld example="49.99" label={t('money.pct.number')} value={base} onChangeText={setBase} keyboardType="decimal-pad" digits invalid={!!base.trim() && !b} />
      <Row style={{ marginBottom: 8 }}>
        <Pill label={t('money.pct.plus')} selected={!minus} onPress={() => setMinus(false)} />
        <Pill label={t('money.pct.minus')} selected={minus} onPress={() => setMinus(true)} />
      </Row>
      <Fld example="8" label={t('money.pct.percent')} value={pct} onChangeText={setPct} keyboardType="decimal-pad" digits invalid={!!pct.trim() && !p} />
      {res && b && p ? (
        <PctOut
          title={t('money.pct.adjust')}
          big={{ label: t('money.pct.result'), value: shownNumber(res.result, syntax) }}
          rows={[
            { label: minus ? t('money.pct.takenOff') : t('money.pct.added'), value: shownNumber(res.amount, syntax) },
            ...(isExactWithin(res.result, 2) ? [] : [{ label: t('money.pct.toCent'), value: formatMoney(res.result, syntax) }]),
          ]}
          sums={adjustSums(b, p, res, dir, n)}
          says={[
            t('money.pct.say.means', { pct: n(p) }),
            t(minus ? 'money.pct.say.minus' : 'money.pct.say.plus', { base: n(b), pct: n(p), amount: n(res.amount), result: shownNumber(res.result, syntax) }),
          ]}
          share={[{ label: t('money.pct.number'), value: n(b) }, { label: `${minus ? '−' : '+'} ${n(p)}%`, value: shownNumber(res.amount, syntax) }]}
          notes={[t('money.pct.note')]}
        />
      ) : <Notice text={base.trim() || pct.trim() ? t('money.bad') : t('money.pct.hint')} problem={!!(base.trim() || pct.trim())} />}
    </>
  );
}

function Percent() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<PctKind>(() => peekPendingMoneyTarget()?.pct ?? shotEnum('pct', PCT_KINDS, 'of'));
  return (
    <>
      <Row style={{ marginBottom: 8 }}>
        {PCT_KINDS.map((k) => (
          <Pill key={k} label={t(`money.pct.kind.${k}`)} selected={kind === k} onPress={() => setKind(k)} />
        ))}
      </Row>
      <Enter key={kind}>
        {kind === 'of' ? <PercentOf /> : kind === 'what' ? <WhatPercent /> : kind === 'change' ? <PercentChange /> : <AdjustPercent />}
      </Enter>
    </>
  );
}

/** How much you save with one discount, or two taken one after the other (20% off, then 10% off is 28% off, not 30%). */
function Save() {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const syntax = useSyntax();
  const [price, setPrice] = useState(shotStr('sprice', '100'));
  const [first, setFirst] = useState(shotStr('off1', '20'));
  const [second, setSecond] = useState(shotStr('off2', '10'));
  const [tax, setTax] = useState(shotStr('stax', ''));
  const p = parseAmount(price, syntax);
  const d1 = parseAmount(first, syntax);
  const d2 = second.trim() ? parseAmount(second, syntax) : null;
  const x = tax.trim() ? parseAmount(tax, syntax) : Rat.ZERO;
  const ready = !!(p && d1 && x && (!second.trim() || d2));
  const out = ready ? savings(p!, d2 ? [d1!, d2] : [d1!], x!) : null;
  const m = (r: Rat) => formatMoney(r, syntax);
  const n = plainFmt(syntax);
  const live = out && out.ok ? `${m(out.value.final)}|${m(out.value.saved)}` : '';
  const landed = useSettled(live, 450);

  let result: React.ReactNode = <Notice text={price.trim() || first.trim() ? t('money.bad') : t('money.pct.hint')} problem={!!(price.trim() || first.trim())} />;
  if (out && !out.ok) result = <Notice text={t('money.save.errRange')} problem />;
  if (out && out.ok && p && d1 && x) {
    const s = out.value;
    const two = s.steps.length > 1;
    const effective = shownPercent(s.effectivePct, syntax, 2);
    const says = [
      t('money.say.price', { price: m(p) }),
      two
        ? t('money.save.say.two', { first: n(d1), second: n(d2!), saved: m(s.saved), effective })
        : t('money.say.off', { pct: n(d1), saved: m(s.saved) }),
      t('money.say.after', { after: m(s.discounted) }),
      ...(x.sign() !== 0 ? [t('money.say.tax', { pct: n(x), final: m(s.final) })] : []),
    ];
    result = (
      <>
        <ResultLand resultKey={landed} skipOn={live} minHeight={two ? 190 : 150}>
          <Card fill={fill} style={{ padding: 16 }}>
            <Line label={t('money.price')} value={m(s.price)} />
            <Line label={t('money.saved')} value={m(s.saved)} />
            {two ? <Line label={t('money.save.together')} value={effective} /> : null}
            {x.sign() !== 0 ? <Line label={t('money.tax')} value={m(s.tax)} /> : null}
            <Rule />
            <Line big label={t('money.final')} value={m(s.final)} />
            {two && s.overstated.sign() > 0 ? (
              <Text variant="small" tone="soft" style={{ marginTop: 6 }}>
                {t('money.save.notAdded', { added: shownPercent(s.addedPct, syntax, 2), effective, difference: m(s.overstated) })}
              </Text>
            ) : null}
          </Card>
        </ResultLand>
        <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
          <ShareLink
            card={{
              tool: 'money',
              title: t('money.save.title'),
              lines: [
                { label: t('money.price'), value: m(s.price) },
                { label: t('money.saved'), value: `${m(s.saved)} (${effective})` },
                { label: t('money.final'), value: m(s.final), big: true },
              ],
              note: two ? t('money.save.notAdded', { added: shownPercent(s.addedPct, syntax, 2), effective, difference: m(s.overstated) }) : undefined,
            }}
          />
        </View>
        <Reason sums={savingsSums(s, x, n, moneyWorkingFmt(syntax), syntax).map((r) => ({ name: t(r.nameKey), sum: r.sum }))} says={says} />
        <Notes lines={[t('money.save.note')]} />
      </>
    );
  }
  const eg = m(Rat.of(1250, 100));
  return (
    <>
      <Fld example={eg} label={t('money.price')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" digits invalid={!!price.trim() && !p} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 12 }}>
        <Fld example="20" flex={1} label={t('money.save.first')} value={first} onChangeText={setFirst} keyboardType="decimal-pad" digits invalid={!!first.trim() && !d1} />
        <Fld example="10" flex={1} label={t('money.save.second')} value={second} onChangeText={setSecond} keyboardType="decimal-pad" digits invalid={!!second.trim() && !d2} />
      </View>
      <Fld example="8" label={t('money.taxPct')} value={tax} onChangeText={setTax} keyboardType="decimal-pad" digits invalid={!!tax.trim() && !x} />
      {result}
    </>
  );
}

function Money() {
  const { t } = useTranslation();
  // a task from Home can name the mode (and the percentage kind) to open; it is read once, then cleared
  const [mode, setMode] = useState<'split' | 'discount' | 'percent' | 'save'>(() => peekPendingMoneyTarget()?.mode ?? shotEnum('mode', ['split', 'discount', 'percent', 'save'] as const, 'split'));
  useEffect(() => { clearPendingMoneyTarget(); }, []);
  // a tapped example remounts the form (new key) with that example's numbers
  const [seed, setSeed] = useState<{ n: number; ex: SplitSeed | DiscountSeed } | null>(null);
  const applyExample = (e: ModuleExample) => {
    const ex = EXAMPLES[e.index];
    setMode(ex.mode);
    setSeed((s) => ({ n: (s?.n ?? 0) + 1, ex }));
  };
  const ex = seed?.ex;
  return (
    <Screen title={t('money.title')} moduleId="money" onExample={applyExample}>
      <Row style={{ marginBottom: 8 }}>
        <Pill label={t('money.split')} selected={mode === 'split'} onPress={() => setMode('split')} />
        <Pill label={t('money.discount')} selected={mode === 'discount'} onPress={() => setMode('discount')} />
        <Pill label={t('money.percent')} selected={mode === 'percent'} onPress={() => setMode('percent')} />
        <Pill label={t('money.save.pill')} selected={mode === 'save'} onPress={() => setMode('save')} />
      </Row>
      {/* the form steps in (the enter token) whenever it is new: first show, the other mode, or an example filled in */}
      <Enter key={`${mode}-${seed?.n ?? 0}`}>
        {mode === 'split' ? <Split seed={ex?.mode === 'split' ? ex : undefined} />
          : mode === 'discount' ? <Discount seed={ex?.mode === 'discount' ? ex : undefined} />
          : mode === 'percent' ? <Percent />
          : <Save />}
      </Enter>
    </Screen>
  );
}

export default withTool('money', Money);
