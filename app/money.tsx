import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Rat } from '../src/engine/rat';
import { clampPct, discount, tipSplit } from '../src/engine/money';
import { formatRatDecimal } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { formatMoney, parseAmount, unevenShares } from '../src/features/money';
import { useSettings } from '../src/state/settings';
import { useMode } from '../src/features/mode';
import { i18n } from '../src/i18n';
import { shotEnum, shotNum, shotStr } from '../src/shot/params';
import type { ModuleExample } from '../src/modules/examples';
import { Card, Field, Pill, Row, Rule, Screen, ShareLink, Stepper, Text, useTheme, withTool } from '../src/ui';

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
 * How the answer was reached, under the result. Study: each line as a sum, with its name.
 * Calm: the same thing as short sentences, one thought per line. Everyday: nothing, just the answer.
 */
function Reason({ sums, says }: { sums: readonly { name: string; sum: string }[]; says: readonly string[] }) {
  const { t } = useTranslation();
  const { space, calm } = useMode();
  if (!calm && space !== 'study') return null;
  return (
    <Card style={{ padding: 14, marginTop: 10 }}>
      <Text variant="micro" tone="soft" style={{ marginBottom: 6 }}>{t(calm ? 'money.inWords' : 'money.working')}</Text>
      {calm
        ? says.map((line, i) => <Text key={i} variant="body" style={{ marginBottom: 6 }}>{line}</Text>)
        : sums.map((x, i) => (
          <View key={i} style={{ marginBottom: 6 }}>
            <Text variant="micro" tone="soft">{x.name}</Text>
            <Text variant="bodyBold" style={DIG}>{x.sum}</Text>
          </View>
        ))}
    </Card>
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

  return (
    <>
      <Field label={t('money.bill')} value={bill} onChangeText={setBill} keyboardType="decimal-pad" digits invalid={!!bill.trim() && !b} />
      <Field label={t('money.tipPct')} value={tipText} onChangeText={setTipText} keyboardType="decimal-pad" digits invalid={!!tipText.trim() && !pct} />
      <Row style={{ marginBottom: 12 }}>
        {TIPS.map((p) => (
          <Pill key={p} label={`${p}%`} selected={tipText.trim() === p} onPress={() => setTipText(p)} />
        ))}
        <Pill label={t('money.roundUp')} selected={up} onPress={() => setUp((v) => !v)} />
      </Row>
      <View style={{ flexDirection: 'row', marginBottom: 12 }}>
        <Stepper label={t('money.people')} value={people} onChange={setPeople} />
      </View>
      {out ? (
        <>
          <Card fill={fill} style={{ padding: 16 }}>
            <Line label={t('money.tip')} value={m(out.tip)} />
            <Line label={t('money.total')} value={m(out.total)} />
            <Rule />
            <Line big label={t('money.each')} value={m(out.shares[0])} />
            {uneven ? (
              <Text variant="small" tone="soft">{t('money.uneven', { count: uneven.loCount, amount: m(uneven.lo) })}</Text>
            ) : null}
          </Card>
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

  return (
    <>
      <Field label={t('money.price')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" digits invalid={!!price.trim() && !p} />
      <View style={{ flexDirection: 'row', columnGap: 12 }}>
        <Field flex={1} label={t('money.discountPct')} value={off} onChangeText={setOff} keyboardType="decimal-pad" digits invalid={!!off.trim() && !d} />
        <Field flex={1} label={t('money.taxPct')} value={tax} onChangeText={setTax} keyboardType="decimal-pad" digits invalid={!!tax.trim() && !x} />
      </View>
      {out ? (
        <>
          <Card fill={fill} style={{ padding: 16 }}>
            <Line label={t('money.saved')} value={m(out.saved)} />
            <Line label={t('money.after')} value={m(out.discounted)} />
            <Rule />
            <Line big label={t('money.final')} value={m(out.final)} />
          </Card>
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

function Money() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'split' | 'discount'>(shotEnum('mode', ['split', 'discount'] as const, 'split'));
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
      </Row>
      {mode === 'split'
        ? <Split key={seed?.n ?? 0} seed={ex?.mode === 'split' ? ex : undefined} />
        : <Discount key={seed?.n ?? 0} seed={ex?.mode === 'discount' ? ex : undefined} />}
    </Screen>
  );
}

export default withTool('money', Money);
