import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { DEFAULT_GRADE_TABLE, MAX_POINTS, type CourseLevel } from '../src/engine/grades';
import { Rat } from '../src/engine/rat';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import type { ModuleExample } from '../src/modules/examples';
import { Card, Enter, Field, Pill, Press, ResultLand, Row, Rule, Screen, ShareLink, Text, useTheme, withTool } from '../src/ui';
import { useSettled } from '../src/ui/Receipt';
import { Line, Notes, Notice, Working } from '../src/modules/everyday/kit';
import { shownFixed, shownNumber } from '../src/modules/everyday/format';
import {
  buildGpa, defaultScale, emptyRow, gpaSums, type GradeProblem, type PriorState, type RowState, type ScaleState,
} from '../src/modules/grades/model';

const MAX_ROWS = 30;
const LEVELS: readonly CourseLevel[] = ['regular', 'honors', 'ap'];

/** What the three "?" examples fill in, in the order of modules.grades.ex1..3 in the locale file. */
interface Seed { rows: Omit<RowState, 'id'>[]; weighted: boolean; prior: PriorState }
const TERM: Omit<RowState, 'id'>[] = [
  { grade: 'A', credits: '3', level: 'regular' },
  { grade: 'B+', credits: '4', level: 'regular' },
  { grade: 'C', credits: '3', level: 'regular' },
  { grade: 'A-', credits: '2', level: 'regular' },
];
const NO_PRIOR: PriorState = { on: false, gpa: '', credits: '' };
const EXAMPLES: readonly Seed[] = [
  { rows: TERM, weighted: false, prior: NO_PRIOR },
  { rows: TERM.map((r, i) => (i === 0 ? { ...r, level: 'ap' as const } : i === 1 ? { ...r, level: 'honors' as const } : r)), weighted: true, prior: NO_PRIOR },
  { rows: TERM, weighted: false, prior: { on: true, gpa: '3.50', credits: '60' } },
];

/** The wording of what is wrong, with the row it is on. */
function problemText(t: TFunction, p: GradeProblem): string {
  switch (p.where) {
    case 'course': return t(`grades.error.${p.code}`, { n: p.index + 1, grade: p.grade, max: MAX_POINTS });
    case 'scale': return t('grades.error.scale', { letter: p.letter, max: MAX_POINTS });
    case 'bonus': return t(p.index === 0 ? 'grades.error.bonusHonors' : 'grades.error.bonusAp', { max: MAX_POINTS });
    case 'prior': return t('grades.error.prior', { max: MAX_POINTS });
    case 'count': return t('grades.error.count', { max: MAX_ROWS });
    case 'noCredits': return t('grades.error.noCredits');
  }
}

function GradesForm({ seed }: { seed?: Seed }) {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  const nextId = useRef(100);
  const [rows, setRows] = useState<RowState[]>(() =>
    seed ? seed.rows.map((r, i) => ({ ...r, id: i + 1 })) : [emptyRow(1), emptyRow(2), emptyRow(3)],
  );
  const [weighted, setWeighted] = useState(seed?.weighted ?? false);
  const [prior, setPrior] = useState<PriorState>(seed?.prior ?? NO_PRIOR);
  const [scale, setScale] = useState<ScaleState>(defaultScale);
  const [scaleOpen, setScaleOpen] = useState(false);

  const built = useMemo(() => buildGpa(rows, scale, { weighted, prior }, syntax), [rows, scale, weighted, prior, syntax]);
  const problem = built.kind === 'problem' ? built.problem : null;
  const scaleShown = scaleOpen || problem?.where === 'scale' || problem?.where === 'bonus';
  const setRow = (id: number, patch: Partial<RowState>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const addRow = () => setRows((rs) => (rs.length >= MAX_ROWS ? rs : [...rs, emptyRow(nextId.current++)]));
  const removeRow = (id: number) => setRows((rs) => (rs.length <= 1 ? [emptyRow(nextId.current++)] : rs.filter((r) => r.id !== id)));

  const live = built.kind === 'ok' ? `${built.result.shown.toString()}|${built.result.cumulative?.shown.toString() ?? ''}` : '';
  const landed = useSettled(live, 450);
  const n = (r: Parameters<typeof shownNumber>[0]) => shownNumber(r, syntax, 6);

  let result: React.ReactNode = <Notice text={t('grades.hint')} problem={false} />;
  if (problem) result = <Notice text={problemText(t, problem)} problem />;
  if (built.kind === 'ok') {
    const g = built.result;
    const cu = g.cumulative;
    const termGpa = shownFixed(g.gpa, syntax, 2);
    const headline = cu ? shownFixed(cu.gpa, syntax, 2) : termGpa;
    const sums = gpaSums(g, built.rowOf, {
      course: (num, grade) => t('grades.courseGrade', { n: num, grade }),
      quality: t('grades.points'),
      credits: t('grades.creditsTotal'),
      gpa: t('grades.gpaTerm'),
      prior: t('grades.priorPoints'),
      cumulative: t('grades.gpaCumulative'),
    }, syntax);
    const says = [
      t('grades.say.term', { count: g.rows.length, credits: n(g.credits) }),
      t('grades.say.points', { points: n(g.qualityPoints) }),
      t('grades.say.divide', { points: n(g.qualityPoints), credits: n(g.credits), gpa: termGpa }),
      ...(cu ? [t('grades.say.cumulative', { prior: n(cu.priorGpa), credits: n(cu.priorCredits), gpa: headline })] : []),
    ];
    result = (
      <>
        <ResultLand resultKey={landed} skipOn={live} minHeight={cu ? 190 : 150}>
          <Card fill={fill} style={{ padding: 16 }}>
            {cu ? <Line label={t('grades.gpaTerm')} value={termGpa} /> : null}
            <Line big label={t(cu ? 'grades.gpaCumulative' : 'grades.gpa')} value={headline} />
            <Rule />
            <Line label={t('grades.creditsTotal')} value={n(g.credits)} />
            <Line label={t('grades.points')} value={n(g.qualityPoints)} />
            {cu ? <Line label={t('grades.creditsAll')} value={n(cu.credits)} /> : null}
          </Card>
        </ResultLand>
        <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
          <ShareLink
            card={{
              tool: 'grades',
              title: t('grades.title'),
              lines: [
                { label: t('grades.creditsTotal'), value: n(g.credits) },
                ...(cu ? [{ label: t('grades.gpaTerm'), value: termGpa }] : []),
                { label: t(cu ? 'grades.gpaCumulative' : 'grades.gpa'), value: headline, big: true },
              ],
              note: t('grades.note.school'),
            }}
          />
        </View>
        <Working sums={sums} says={says} line={says[2]} />
        <Notes lines={g.noteKeys.map((k) => t(k))} />
      </>
    );
  }

  const bad = (i: number, field: 'grade' | 'credits') => problem?.where === 'course' && problem.index === i && problem.field === field;
  const scaleBad = (i: number) => problem?.where === 'scale' && problem.index === i;
  const priorBad = (f: 'gpa' | 'credits') => problem?.where === 'prior' && problem.fields.includes(f);
  const letters = DEFAULT_GRADE_TABLE.map((r) => r.letter);
  const triples: number[][] = [];
  for (let i = 0; i < letters.length; i += 3) triples.push(letters.slice(i, i + 3).map((_, j) => i + j));

  return (
    <>
      {rows.map((r, i) => (
        <View key={r.id} style={{ marginBottom: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 10 }}>
            <Field flex={1} label={t('grades.gradeN', { n: i + 1 })} value={r.grade} onChangeText={(grade) => setRow(r.id, { grade })} placeholder={t('grades.ph.grade')} autoCapitalize="characters" digits invalid={bad(i, 'grade')} />
            <Field flex={1} label={t('grades.credits')} value={r.credits} onChangeText={(credits) => setRow(r.id, { credits })} placeholder={t('grades.ph.credits')} keyboardType="decimal-pad" digits invalid={bad(i, 'credits')} />
            <Press onPress={() => removeRow(r.id)} accessibilityRole="button" accessibilityLabel={t('grades.removeN', { n: i + 1 })} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', marginTop: 18 }}>
              <Text variant="small" tone="accent">✕</Text>
            </Press>
          </View>
          {weighted ? (
            <Row style={{ marginBottom: 10, marginTop: -4 }}>
              {LEVELS.map((lv) => (
                <Pill key={lv} label={t(`grades.level.${lv}`)} selected={r.level === lv} onPress={() => setRow(r.id, { level: lv })} accessibilityLabel={`${t('grades.gradeN', { n: i + 1 })}: ${t(`grades.level.${lv}`)}`} />
              ))}
            </Row>
          ) : null}
        </View>
      ))}
      <Row style={{ marginBottom: 8 }}>
        <Pill label={`+ ${t('grades.add')}`} onPress={addRow} accessibilityLabel={t('grades.add')} />
        <Pill label={t('grades.weighted')} selected={weighted} onPress={() => setWeighted((v) => !v)} />
        <Pill label={t('grades.prior')} selected={prior.on} onPress={() => setPrior((p) => ({ ...p, on: !p.on }))} />
        <Pill label={t('grades.scale')} selected={scaleShown} onPress={() => setScaleOpen((v) => !v)} />
      </Row>

      {prior.on ? (
        <View style={{ flexDirection: 'row', columnGap: 10 }}>
          <Field flex={1} label={t('grades.priorGpa')} value={prior.gpa} onChangeText={(gpa) => setPrior((p) => ({ ...p, gpa }))} placeholder={t('grades.ph.gpa', { gpa: shownFixed(Rat.of('3.5'), syntax) })} keyboardType="decimal-pad" digits invalid={priorBad('gpa')} />
          <Field flex={1} label={t('grades.priorCredits')} value={prior.credits} onChangeText={(credits) => setPrior((p) => ({ ...p, credits }))} placeholder={t('grades.ph.priorCredits')} keyboardType="decimal-pad" digits invalid={priorBad('credits')} />
        </View>
      ) : null}

      {scaleShown ? (
        <Card fill={fill} style={{ padding: 14, marginBottom: 12 }}>
          <Text variant="bodyBold" accessibilityRole="header">{t('grades.scale')}</Text>
          <Text variant="small" tone="soft" style={{ marginBottom: 8 }}>{t('grades.scaleHint')}</Text>
          {triples.map((idxs) => (
            <View key={idxs[0]} style={{ flexDirection: 'row', columnGap: 8 }}>
              {idxs.map((i) => (
                <Field key={i} flex={1} label={letters[i]} value={scale.points[i]} onChangeText={(v) => setScale((s) => ({ ...s, points: s.points.map((p, k) => (k === i ? v : p)) }))} keyboardType="decimal-pad" digits invalid={scaleBad(i)} />
              ))}
              {idxs.length < 3 ? Array.from({ length: 3 - idxs.length }, (_, k) => <View key={`pad${k}`} style={{ flex: 1 }} />) : null}
            </View>
          ))}
          {weighted ? (
            <View style={{ flexDirection: 'row', columnGap: 8 }}>
              <Field flex={1} label={t('grades.bonusHonors')} value={scale.honors} onChangeText={(honors) => setScale((s) => ({ ...s, honors }))} keyboardType="decimal-pad" digits invalid={problem?.where === 'bonus' && problem.index === 0} />
              <Field flex={1} label={t('grades.bonusAp')} value={scale.ap} onChangeText={(ap) => setScale((s) => ({ ...s, ap }))} keyboardType="decimal-pad" digits invalid={problem?.where === 'bonus' && problem.index === 1} />
            </View>
          ) : null}
          <Row>
            <Pill label={t('grades.resetScale')} onPress={() => setScale(defaultScale())} />
          </Row>
        </Card>
      ) : null}

      {result}
    </>
  );
}

function GradesScreen() {
  const { t } = useTranslation();
  // a tapped example remounts the form (new key) with that example's courses
  const [seed, setSeed] = useState<{ n: number; ex: Seed } | null>(null);
  const applyExample = (e: ModuleExample) => setSeed((s) => ({ n: (s?.n ?? 0) + 1, ex: EXAMPLES[e.index] }));
  return (
    <Screen title={t('grades.title')} moduleId="grades" onExample={applyExample}>
      <Enter key={seed?.n ?? 0}>
        <GradesForm seed={seed?.ex} />
      </Enter>
    </Screen>
  );
}

export default withTool('grades', GradesScreen);
