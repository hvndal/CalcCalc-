import React, { useEffect, useMemo, useState } from 'react';
import { AppState, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Rat } from '../src/engine/rat';
import { formatYmd, parseYmd, type Ymd } from '../src/engine/dates';
import { formatInteger } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { shotEnum, shotStr } from '../src/shot/params';
import type { ModuleExample } from '../src/modules/examples';
import { Card, Enter, Pill, ResultLand, Row, Rule, Screen, ShareLink, useTheme, withTool } from '../src/ui';
import { useSettled } from '../src/ui/Receipt';
import { Fld, Line, Notes, Notice, Working } from '../src/modules/everyday/kit';
import { shownNumber } from '../src/modules/everyday/format';
import { DateInput, TimeInput } from '../src/modules/dates/Inputs';
import {
  added, ageView, between, clock24, EMPTY_DATE, fieldsOf, readClock, readCount, readDate,
  shift, switchClock, todayYmd, type DateFields, type TimeFields,
} from '../src/modules/dates/model';

type Mode = 'between' | 'add' | 'age' | 'time';
const MODES = ['between', 'add', 'age', 'time'] as const;

/** What the three "?" examples fill in, in the order of modules.dates.ex1..3 in the locale file. */
type Seed =
  | { mode: 'between'; from: DateFields; to: DateFields }
  | { mode: 'age'; birth: DateFields; on: DateFields }
  | { mode: 'time'; start: TimeFields; end: TimeFields };

const examples = (today: Ymd): readonly Seed[] => [
  { mode: 'between', from: fieldsOf({ y: 2026, m: 3, d: 3 }), to: fieldsOf({ y: 2026, m: 12, d: 31 }) },
  { mode: 'age', birth: fieldsOf({ y: 1990, m: 5, d: 15 }), on: fieldsOf(today) },
  { mode: 'time', start: { h: '10', m: '00', pm: true }, end: { h: '6', m: '00', pm: false } },
];

/** A date from the screenshot URL (`?name=2026-03-03`), else the fallback. Only active in the screenshot web build. */
function shotDate(name: string, fallback: DateFields): DateFields {
  const raw = shotStr(name, '');
  if (!raw) return fallback;
  const r = parseYmd(raw);
  return r.ok ? fieldsOf(r.value) : fallback;
}

/** The words a date screen needs: counts with their plural forms, weekday names, "3 years, 2 months". */
function useWords() {
  const { t } = useTranslation();
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  const count = (key: 'nYears' | 'nMonths' | 'nWeeks' | 'nDays', n: number) => t(`dates.${key}`, { count: n, n: formatInteger(BigInt(n), syntax) });
  /** "1 year, 2 months": the non-zero parts in order; when every part is 0, the last one (so it reads "0 days"). */
  const join = (list: readonly (readonly [number, 'nYears' | 'nMonths' | 'nWeeks' | 'nDays'])[]) => {
    const shown = list.filter(([n]) => n !== 0);
    const use = shown.length ? shown : [list[list.length - 1]];
    return use.map(([n, k]) => count(k, n)).join(', ');
  };
  const day = (w: number) => t(`dates.weekday.${w}`);
  const hm = (minutes: number) => t('dates.hm', { h: Math.floor(minutes / 60), m: minutes % 60 });
  return { t, syntax, count, join, day, hm };
}

function ResultCard({ live, minHeight, children }: { live: string; minHeight: number; children: React.ReactNode }) {
  const { fill } = useTheme();
  // the result lands once the typing pauses, not on every keystroke; the numbers themselves are always live
  const landed = useSettled(live, 450);
  return (
    <ResultLand resultKey={landed} skipOn={live} minHeight={minHeight}>
      <Card fill={fill} style={{ padding: 16 }}>{children}</Card>
    </ResultLand>
  );
}

function Between({ seed, today }: { seed?: Extract<Seed, { mode: 'between' }>; today: Ymd }) {
  const { t, count, join, day } = useWords();
  const [from, setFrom] = useState<DateFields>(seed?.from ?? shotDate('from', fieldsOf(today)));
  const [to, setTo] = useState<DateFields>(seed?.to ?? shotDate('to', EMPTY_DATE));
  const a = useMemo(() => readDate(from), [from]);
  const b = useMemo(() => readDate(to), [to]);
  const out = useMemo(() => (a && b ? between(a, b) : null), [a, b]);
  const todayFields = useMemo(() => fieldsOf(today), [today]);

  let result: React.ReactNode = <Notice text={t('dates.hint.between')} problem={false} />;
  if (a && b && !out) result = <Notice text={t('dates.err.range')} problem />;
  if (out) {
    const s = out.span;
    const f = formatYmd(out.from);
    const e = formatYmd(out.to);
    const weeksText = join([[s.weeks, 'nWeeks'], [s.weekDays, 'nDays']]);
    const spanText = join([[s.years, 'nYears'], [s.months, 'nMonths'], [s.days, 'nDays']]);
    const apart = count('nDays', s.totalDays);
    const says = [
      t('dates.say.between', { from: f, to: e, days: apart }),
      t('dates.say.weeks', { weeks: weeksText }),
      t('dates.say.span', { span: spanText }),
    ];
    result = (
      <>
        <ResultCard live={`${f}|${e}`} minHeight={190}>
          <Line big label={t('dates.apart')} value={apart} />
          <Line label={t('dates.weeks')} value={weeksText} />
          <Line label={t('dates.calendar')} value={spanText} />
          <Rule />
          <Line label={f} value={day(out.weekdayFrom)} />
          <Line label={e} value={day(out.weekdayTo)} />
        </ResultCard>
        <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
          <ShareLink
            card={{
              tool: 'dates',
              title: t('dates.mode.between'),
              lines: [
                { label: t('dates.from'), value: `${f}, ${day(out.weekdayFrom)}` },
                { label: t('dates.to'), value: `${e}, ${day(out.weekdayTo)}` },
                { label: t('dates.weeks'), value: weeksText },
                { label: t('dates.apart'), value: apart, big: true },
              ],
            }}
          />
        </View>
        <Working
          sums={[
            { name: t('dates.apart'), sum: `${f} → ${e} = ${apart}` },
            { name: t('dates.weeks'), sum: `${s.totalDays} ÷ 7 = ${weeksText}` },
            ...(s.totalMonths > 0 ? [{ name: t('dates.wholeMonths'), sum: `${f} + ${count('nMonths', s.totalMonths)} = ${formatYmd(out.anchor)}` }] : []),
            { name: t('dates.daysLeft'), sum: `${formatYmd(out.anchor)} → ${e} = ${count('nDays', s.days)}` },
          ]}
          says={says}
        />
        <Notes lines={[...(s.reversed ? [t('dates.reversed')] : []), t('dates.note.span')]} />
      </>
    );
  }
  return (
    <>
      <DateInput label={t('dates.from')} value={from} onChange={setFrom} today={todayFields} />
      <DateInput label={t('dates.to')} value={to} onChange={setTo} today={todayFields} />
      {result}
    </>
  );
}

function Add({ today }: { today: Ymd }) {
  const { t, count, join, day } = useWords();
  const [start, setStart] = useState<DateFields>(shotDate('start', fieldsOf(today)));
  const [minus, setMinus] = useState(false);
  const [years, setYears] = useState(shotStr('years', ''));
  const [months, setMonths] = useState(shotStr('months', ''));
  const [weeks, setWeeks] = useState(shotStr('weeks', ''));
  const [days, setDays] = useState(shotStr('days', '30'));
  const s = useMemo(() => readDate(start), [start]);
  const y = readCount(years), mo = readCount(months), w = readCount(weeks), d = readCount(days);
  const countsOk = y !== null && mo !== null && w !== null && d !== null;
  const any = countsOk && y + mo + w + d > 0;
  const sign = minus ? -1 : 1;
  const out = useMemo(
    () => (s && countsOk && any ? added(s, { years: y, months: mo, weeks: w, days: d }, sign) : null),
    [s, countsOk, any, y, mo, w, d, sign],
  );
  const todayFields = useMemo(() => fieldsOf(today), [today]);

  let result: React.ReactNode = <Notice text={t('dates.hint.add')} problem={false} />;
  if (s && countsOk && any && !out) result = <Notice text={t('dates.err.range')} problem />;
  if (out && s) {
    const f = formatYmd(s);
    const r = formatYmd(out.result);
    const amount = join([[y!, 'nYears'], [mo!, 'nMonths'], [w!, 'nWeeks'], [d!, 'nDays']]);
    const op = minus ? '−' : '+';
    const says = [t(minus ? 'dates.say.minus' : 'dates.say.plus', { start: f, amount, result: r, day: day(out.weekday) })];
    result = (
      <>
        <ResultCard live={`${f}|${r}`} minHeight={130}>
          <Line big label={t('dates.theDate')} value={r} />
          <Line label={t('dates.weekdayOf')} value={day(out.weekday)} />
        </ResultCard>
        <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
          <ShareLink
            card={{
              tool: 'dates',
              title: t('dates.mode.add'),
              lines: [
                { label: t('dates.start'), value: f },
                { label: `${op} ${amount}`, value: day(out.weekday) },
                { label: t('dates.theDate'), value: r, big: true },
              ],
            }}
          />
        </View>
        <Working
          sums={out.steps.map((st) => ({
            name: st.kind === 'months' ? t('dates.months') : t('dates.days'),
            sum: `${formatYmd(st.from)} ${st.amount < 0 ? '−' : '+'} ${count(st.kind === 'months' ? 'nMonths' : 'nDays', Math.abs(st.amount))} = ${formatYmd(st.to)}`,
          }))}
          says={says}
          line={says[0]}
        />
        <Notes lines={[...(out.clamped ? [t('dates.note.monthEnd')] : [])]} />
      </>
    );
  }
  return (
    <>
      <DateInput label={t('dates.start')} value={start} onChange={setStart} today={todayFields} />
      <Row style={{ marginBottom: 8 }}>
        <Pill label={t('dates.plus')} selected={!minus} onPress={() => setMinus(false)} />
        <Pill label={t('dates.minus')} selected={minus} onPress={() => setMinus(true)} />
      </Row>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 10 }}>
        <Fld example="1" flex={1} label={t('dates.years')} value={years} onChangeText={setYears} keyboardType="number-pad" digits invalid={readCount(years) === null} />
        <Fld example="3" flex={1} label={t('dates.months')} value={months} onChangeText={setMonths} keyboardType="number-pad" digits invalid={readCount(months) === null} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 10 }}>
        <Fld example="2" flex={1} label={t('dates.weeks')} value={weeks} onChangeText={setWeeks} keyboardType="number-pad" digits invalid={readCount(weeks) === null} />
        <Fld example="30" flex={1} label={t('dates.days')} value={days} onChangeText={setDays} keyboardType="number-pad" digits invalid={readCount(days) === null} />
      </View>
      {result}
    </>
  );
}

function Age({ seed, today }: { seed?: Extract<Seed, { mode: 'age' }>; today: Ymd }) {
  const { t, count, join, day } = useWords();
  const [birth, setBirth] = useState<DateFields>(seed?.birth ?? shotDate('birth', EMPTY_DATE));
  const [on, setOn] = useState<DateFields>(seed?.on ?? shotDate('on', fieldsOf(today)));
  const b = useMemo(() => readDate(birth), [birth]);
  const o = useMemo(() => readDate(on), [on]);
  const out = useMemo(() => (b && o ? ageView(b, o) : null), [b, o]);
  const todayFields = useMemo(() => fieldsOf(today), [today]);

  let result: React.ReactNode = <Notice text={t('dates.hint.age')} problem={false} />;
  if (out === 'order') result = <Notice text={t('dates.err.order')} problem />;
  else if (b && o && out === null) result = <Notice text={t('dates.err.range')} problem />;
  if (out && out !== 'order' && b && o) {
    const a = out.age;
    const bs = formatYmd(b);
    const os = formatYmd(o);
    const ageText = join([[a.years, 'nYears'], [a.months, 'nMonths'], [a.days, 'nDays']]);
    const next = a.nextBirthday ? `${formatYmd(a.nextBirthday)}, ${day(out.nextWeekday ?? 0)}` : null;
    const says = [
      t('dates.say.age', { birth: bs, on: os, age: ageText }),
      t('dates.say.ageTotal', { months: count('nMonths', a.totalMonths), days: count('nDays', a.totalDays) }),
      a.isBirthday ? t('dates.say.birthday') : a.daysUntilBirthday !== null ? t('dates.say.nextBirthday', { days: count('nDays', a.daysUntilBirthday), date: next ?? '' }) : t('dates.say.born', { day: day(a.bornOn) }),
    ];
    result = (
      <>
        <ResultCard live={`${bs}|${os}`} minHeight={210}>
          <Line big label={t('dates.age')} value={ageText} />
          <Line label={t('dates.inMonths')} value={count('nMonths', a.totalMonths)} />
          <Line label={t('dates.inWeeks')} value={count('nWeeks', a.totalWeeks)} />
          <Line label={t('dates.inDays')} value={count('nDays', a.totalDays)} />
          <Rule />
          <Line label={t('dates.bornOn')} value={day(a.bornOn)} />
          {a.isBirthday ? (
            <Line label={t('dates.nextBirthday')} value={t('dates.today')} />
          ) : next && a.daysUntilBirthday !== null ? (
            <>
              <Line label={t('dates.nextBirthday')} value={next} />
              <Line label={t('dates.toGo')} value={count('nDays', a.daysUntilBirthday)} />
            </>
          ) : null}
        </ResultCard>
        <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
          <ShareLink
            card={{
              tool: 'dates',
              title: t('dates.mode.age'),
              lines: [
                { label: t('dates.birth'), value: bs },
                { label: t('dates.on'), value: os },
                { label: t('dates.age'), value: ageText, big: true },
              ],
            }}
          />
        </View>
        <Working
          sums={[
            ...(a.years > 0 ? [{ name: t('dates.years'), sum: `${bs} + ${count('nYears', a.years)} = ${formatYmd(out.afterYears)}` }] : []),
            ...(a.months > 0 ? [{ name: t('dates.months'), sum: `${formatYmd(out.afterYears)} + ${count('nMonths', a.months)} = ${formatYmd(out.afterMonths)}` }] : []),
            { name: t('dates.days'), sum: `${formatYmd(out.afterMonths)} → ${os} = ${count('nDays', a.days)}` },
          ]}
          says={says}
          line={says[0]}
        />
        <Notes lines={[t('dates.note.span'), ...(out.leapBirthday ? [t('dates.note.leapBirthday')] : [])]} />
      </>
    );
  }
  return (
    <>
      <DateInput label={t('dates.birth')} value={birth} onChange={setBirth} />
      <DateInput label={t('dates.on')} value={on} onChange={setOn} today={todayFields} />
      {result}
    </>
  );
}

function Time({ seed }: { seed?: Extract<Seed, { mode: 'time' }> }) {
  const { t, syntax, hm } = useWords();
  const [h24, setH24] = useState(false);
  const [start, setStart] = useState<TimeFields>(seed?.start ?? { h: shotStr('sh', '9'), m: shotStr('sm', '00'), pm: shotStr('sp', 'am') === 'pm' });
  const [end, setEnd] = useState<TimeFields>(seed?.end ?? { h: shotStr('eh', '5'), m: shotStr('em', '30'), pm: shotStr('ep', 'pm') === 'pm' });
  const [brk, setBrk] = useState(seed ? '' : shotStr('break', '30'));
  const [full, setFull] = useState(false);
  const a = readClock(start, h24);
  const b = readClock(end, h24);
  const brkN = readCount(brk);
  const out = useMemo(() => (a !== null && b !== null && brkN !== null ? shift(a, b, brkN, full) : null), [a, b, brkN, full]);
  const toggle = () => {
    setStart((s) => switchClock(s, h24, !h24));
    setEnd((e) => switchClock(e, h24, !h24));
    setH24(!h24);
  };

  let result: React.ReactNode = <Notice text={t('dates.hint.time')} problem={false} />;
  if (a !== null && b !== null && brkN !== null && !out) result = <Notice text={t('dates.err.break')} problem />;
  if (out && a !== null && b !== null) {
    const s = out.span;
    const f = clock24(a);
    const e = clock24(b);
    const worked = s.workedMinutes;
    const dec = shownNumber(Rat.of(worked, 60), syntax, 2);
    const total = hm(s.totalMinutes);
    const says = [
      t('dates.say.time', { from: f, to: e, total }),
      ...(out.breakMinutes > 0 ? [t('dates.say.break', { minutes: out.breakMinutes, worked: hm(worked) })] : []),
      t('dates.say.decimal', { hours: dec }),
    ];
    result = (
      <>
        <ResultCard live={`${f}|${e}|${out.breakMinutes}|${full}`} minHeight={150}>
          {out.breakMinutes > 0 ? (
            <>
              <Line label={t('dates.span')} value={total} />
              <Line label={t('dates.break')} value={`− ${t('dates.minutes', { minutes: out.breakMinutes })}`} />
              <Rule />
              <Line big label={t('dates.worked')} value={hm(worked)} />
            </>
          ) : (
            <Line big label={t('dates.span')} value={total} />
          )}
          <Line label={t('dates.asHours')} value={t('dates.hours', { hours: dec })} />
        </ResultCard>
        <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
          <ShareLink
            card={{
              tool: 'dates',
              title: t('dates.mode.time'),
              lines: [
                { label: t('dates.startTime'), value: f },
                { label: t('dates.endTime'), value: e },
                ...(out.breakMinutes > 0 ? [{ label: t('dates.break'), value: t('dates.minutes', { minutes: out.breakMinutes }) }] : []),
                { label: out.breakMinutes > 0 ? t('dates.worked') : t('dates.span'), value: hm(worked), big: true },
              ],
              note: s.crossedMidnight ? t('dates.note.midnight') : undefined,
            }}
          />
        </View>
        <Working
          sums={[
            { name: t('dates.span'), sum: s.crossedMidnight ? `1440 − ${a} + ${b} = ${t('dates.minutes', { minutes: s.totalMinutes })}` : `${b} − ${a} = ${t('dates.minutes', { minutes: s.totalMinutes })}` },
            ...(out.breakMinutes > 0 ? [{ name: t('dates.break'), sum: `${s.totalMinutes} − ${out.breakMinutes} = ${t('dates.minutes', { minutes: worked })}` }] : []),
            { name: t('dates.asHours'), sum: `${worked} ÷ 60 = ${dec}` },
          ]}
          says={says}
          line={says[0]}
        />
        <Notes lines={s.crossedMidnight ? [t('dates.note.midnight')] : []} />
      </>
    );
  }
  return (
    <>
      <Row style={{ marginBottom: 8 }}>
        <Pill label={t('dates.h24')} selected={h24} onPress={toggle} />
        <Pill label={t('dates.fullDay')} selected={full} onPress={() => setFull((v) => !v)} />
      </Row>
      <TimeInput label={t('dates.startTime')} value={start} onChange={setStart} h24={h24} />
      <TimeInput label={t('dates.endTime')} value={end} onChange={setEnd} h24={h24} />
      <Fld example="30" label={t('dates.breakField')} value={brk} onChangeText={setBrk} keyboardType="number-pad" digits invalid={brkN === null} />
      {result}
    </>
  );
}

function Dates() {
  const { t } = useTranslation();
  // "today" is read when the screen opens and again each time the app comes back to the front, so it is never a stale day
  const [today, setToday] = useState<Ymd>(() => {
    const fromShot = parseYmd(shotStr('today', ''));
    return fromShot.ok ? fromShot.value : todayYmd();
  });
  useEffect(() => {
    if (shotStr('today', '')) return; // a screenshot run pins its day
    // the day only changes the stored state when it really changed, so the check each minute costs no re-render
    const refresh = () => setToday((prev) => { const now = todayYmd(); return formatYmd(now) === formatYmd(prev) ? prev : now; });
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    const timer = setInterval(refresh, 60 * 1000); // a screen left open past midnight
    return () => { sub.remove(); clearInterval(timer); };
  }, []);
  const seeds = useMemo(() => examples(today), [today]);
  const [mode, setMode] = useState<Mode>(shotEnum('mode', MODES, 'between'));
  // a tapped example remounts the form (new key) with that example's values
  const [seed, setSeed] = useState<{ n: number; ex: Seed } | null>(null);
  const applyExample = (e: ModuleExample) => {
    const ex = seeds[e.index];
    setMode(ex.mode);
    setSeed((s) => ({ n: (s?.n ?? 0) + 1, ex }));
  };
  const ex = seed?.ex;
  return (
    <Screen title={t('dates.title')} moduleId="dates" onExample={applyExample}>
      <Row style={{ marginBottom: 8 }}>
        {MODES.map((m) => (
          <Pill key={m} label={t(`dates.mode.${m}`)} selected={mode === m} onPress={() => setMode(m)} />
        ))}
      </Row>
      {/* the form steps in (the enter token) whenever it is new: first show, another mode, or an example filled in */}
      <Enter key={`${mode}-${seed?.n ?? 0}`}>
        {mode === 'between' ? <Between today={today} seed={ex?.mode === 'between' ? ex : undefined} />
          : mode === 'add' ? <Add today={today} />
          : mode === 'age' ? <Age today={today} seed={ex?.mode === 'age' ? ex : undefined} />
          : <Time seed={ex?.mode === 'time' ? ex : undefined} />}
      </Enter>
    </Screen>
  );
}

export default withTool('dates', Dates);
