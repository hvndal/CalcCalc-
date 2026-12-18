import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatRatDecimal } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { shotEnum, shotStr } from '../src/shot/params';
import type { ModuleExample } from '../src/modules/examples';
import { Card, Enter, Pill, ResultLand, Row, Rule, Screen, ShareLink, Text, useTheme, withTool } from '../src/ui';
import { useSettled } from '../src/ui/Receipt';
import { Fld, Line, Notes, Notice, Working } from '../src/modules/everyday/kit';
import { shownNumber } from '../src/modules/everyday/format';
import { BMI_NOTE_KEYS } from '../src/engine/body';
import { bmiSums, rangeText, readBmi, type AdultAnswer, type BmiFields, type System } from '../src/modules/health/model';

/** What the three "?" examples fill in, in the order of modules.health.ex1..3 in the locale file. */
interface Seed { system: System; fields: BmiFields }
const EXAMPLES: readonly Seed[] = [
  { system: 'metric', fields: { weight: '70', cm: '175', ft: '', inch: '' } },
  { system: 'imperial', fields: { weight: '160', cm: '', ft: '5', inch: '9' } },
  { system: 'metric', fields: { weight: '82', cm: '190', ft: '', inch: '' } },
];

function Bmi({ seed, adult, onAdult }: { seed?: Seed; adult: AdultAnswer; onAdult: (a: boolean) => void }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  const [system, setSystem] = useState<System>(seed?.system ?? shotEnum('units', ['metric', 'imperial'] as const, 'metric'));
  const [weight, setWeight] = useState(seed?.fields.weight ?? shotStr('weight', ''));
  const [cm, setCm] = useState(seed?.fields.cm ?? shotStr('cm', ''));
  const [ft, setFt] = useState(seed?.fields.ft ?? shotStr('ft', ''));
  const [inch, setInch] = useState(seed?.fields.inch ?? shotStr('in', ''));
  const metric = system === 'metric';

  const read = useMemo(() => readBmi(system, { weight, cm, ft, inch }, adult, syntax), [system, weight, cm, ft, inch, adult, syntax]);
  const unreadable = read.kind === 'unreadable' ? read.field : null;
  const bmi = read.kind === 'ok' ? read.bmi : null;
  const shown = bmi ? formatRatDecimal(bmi.shown, 1, syntax) : '';
  const live = bmi ? `${shown}|${bmi.category}` : '';
  const landed = useSettled(live, 450);
  const n = (r: Parameters<typeof shownNumber>[0], places = 6) => shownNumber(r, syntax, places);

  let result: React.ReactNode = <Notice text={t('body.hint')} problem={false} />;
  if (read.kind === 'unreadable') result = <Notice text={t('body.bad')} problem />;
  else if (read.kind === 'range') {
    const range = rangeText(system, read.code, { lb: t('body.unit.lb'), ft: t('body.unit.ft'), inch: t('body.unit.in') });
    result = <Notice text={t(read.code === 'weight' ? 'body.error.weight' : 'body.error.height', range)} problem />;
  } else if (read.kind === 'unanswered') {
    result = <Notice text={t('body.adult.needed')} problem={false} />;
  } else if (read.kind === 'minor') {
    result = <Notice text={t('body.note.adultsOnly')} problem={false} />;
  } else if (bmi) {
    // kg and cm are SI symbols, the same in every language; lb and in are translated
    const wtext = `${n(metric ? bmi.kg : bmi.lb)} ${metric ? 'kg' : t('body.unit.lb')}`;
    const htext = metric ? `${n(bmi.cm)} cm` : `${n(bmi.inches)} ${t('body.unit.in')}`;
    const sq = n(bmi.squaredHeight);
    const category = t(bmi.categoryKey);
    const says = [
      t('body.say.divide', { weight: wtext, squared: sq, bmi: shown }),
      t('body.say.shown', { bmi: shown }),
      category,
    ];
    result = (
      <>
        <ResultLand resultKey={landed} skipOn={live} minHeight={130}>
          <Card fill={fill} style={{ padding: 16 }}>
            <Line big label={t('body.bmi')} value={shown} />
            <Rule />
            {/* a neutral line in words: a range of the scale, no colour, no verdict and no advice */}
            <Text variant="body">{category}</Text>
          </Card>
        </ResultLand>
        <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
          <ShareLink
            card={{
              tool: 'health',
              title: t('body.title'),
              lines: [
                { label: t('body.weight'), value: wtext },
                { label: t('body.height'), value: htext },
                { value: category },
                { label: t('body.bmi'), value: shown, big: true },
              ],
              note: BMI_NOTE_KEYS.map((k) => t(k)).join(' '),
            }}
          />
        </View>
        <Working
          sums={bmiSums(bmi, { height: t('body.working.height'), squared: t('body.working.squared'), bmi: t('body.bmi'), inch: t('body.unit.in') }, syntax)}
          says={says}
          line={says[0]}
        />
        <Notes lines={BMI_NOTE_KEYS.map((k) => t(k))} />
      </>
    );
  }

  const bad = (f: 'weight' | 'cm' | 'ft' | 'inch') => unreadable === f;
  return (
    <>
      <Row style={{ marginBottom: 8 }}>
        <Pill label={t('body.metric')} selected={metric} onPress={() => setSystem('metric')} />
        <Pill label={t('body.imperial')} selected={!metric} onPress={() => setSystem('imperial')} />
      </Row>
      <Fld example={metric ? '70' : '160'} label={t(metric ? 'body.weightKg' : 'body.weightLb')} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" digits invalid={bad('weight')} />
      {metric ? (
        <Fld example="175" label={t('body.heightCm')} value={cm} onChangeText={setCm} keyboardType="decimal-pad" digits invalid={bad('cm')} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 12 }}>
          <Fld example="5" flex={1} label={t('body.feet')} value={ft} onChangeText={setFt} keyboardType="decimal-pad" digits invalid={bad('ft')} />
          <Fld example="9" flex={1} label={t('body.inches')} value={inch} onChangeText={setInch} keyboardType="decimal-pad" digits invalid={bad('inch')} />
        </View>
      )}
      <Text variant="small" tone="soft" style={{ marginTop: 4 }}>{t('body.adult.question')}</Text>
      <Row style={{ marginBottom: 8 }}>
        <Pill label={t('body.adult.yes')} selected={adult === true} onPress={() => onAdult(true)} />
        <Pill label={t('body.adult.no')} selected={adult === false} onPress={() => onAdult(false)} />
      </Row>
      {result}
    </>
  );
}

function Health() {
  const { t } = useTranslation();
  // a tapped example remounts the form (new key) with that example's numbers; the adult answer is kept across that
  const [seed, setSeed] = useState<{ n: number; ex: Seed } | null>(null);
  const [adult, setAdult] = useState<AdultAnswer>(() => {
    const a = shotStr('adult', '');
    return a === 'yes' ? true : a === 'no' ? false : null;
  });
  const applyExample = (e: ModuleExample) => setSeed((s) => ({ n: (s?.n ?? 0) + 1, ex: EXAMPLES[e.index] }));
  return (
    <Screen title={t('body.title')} moduleId="health" onExample={applyExample}>
      <Enter key={seed?.n ?? 0}>
        <Bmi seed={seed?.ex} adult={adult} onAdult={setAdult} />
      </Enter>
    </Screen>
  );
}

export default withTool('health', Health);
