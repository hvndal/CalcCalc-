import { Enter, Land } from '../src/ui/Motion';
import React, { useMemo, useState } from 'react';
import { Keyboard, TextInput, View } from 'react-native';
import { Press } from '../src/ui/Press';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  appendSymbol, checkArgument, eraseSymbol, formatFormula, lettersOf, parseFormula, prettify, sayFormula, splitArgument, truthTable,
  type Env, type Formula, type LogicWords, type ParseResult,
} from '../src/engine';
import { geometry, palette } from '../src/design/tokens';
import { useMode, type Mode } from '../src/features/mode';
import type { ShareCard } from '../src/features/share';
import type { ModuleExample } from '../src/modules/examples';
import { canOpenTask, TASKS } from '../src/modules/tasks';
import { getModule } from '../src/modules/registry';
import { usePro } from '../src/state/pro';
import { shotEnum, shotNum } from '../src/shot/params';
import { Card, Key, OnFill, Pill, Row, Screen, ShareLink, Text, useTheme, withTool } from '../src/ui';
import { Flow, LitRow } from '../src/ui/Flow';
import { SetsTab } from '../src/modules/logic/Sets';
import { SimplifyTab } from '../src/modules/logic/Simplify';

const SYM = { fontFamily: 'JetBrainsMono_700Bold' } as const;
const MONO = { fontFamily: 'CourierPrime_400Regular' } as const;
/** The symbol keys. Letters first, then the connectives in binding order. */
const STRIP = ['p', 'q', 'r', '¬', '∧', '∨', '→', '↔', '(', ')'] as const;

type Tab = 'argument' | 'table' | 'simplify' | 'sets';
interface Seed { n: number; tab: Tab; premises: string[]; conclusion: string }

const read = (text: string): ParseResult => parseFormula(text);

/** The connectives in the user's language; the sentences come from "name your letters". */
function useWords(): LogicWords {
  const { t } = useTranslation();
  return useMemo(() => ({
    not: (a) => t('logic.say.not', { a }),
    and: (a, b) => t('logic.say.and', { a, b }),
    or: (a, b) => t('logic.say.or', { a, b }),
    imp: (a, b) => t('logic.say.imp', { a, b }),
    iff: (a, b) => t('logic.say.iff', { a, b }),
  }), [t]);
}

/** One line: the formula as typed, and under it the same line in the person's own sentences. */
function LineField({ label, value, parsed, words, onChange, onFocus, focused, locked, mode }: {
  label: string; value: string; parsed: ParseResult; words: string | null;
  onChange: (text: string) => void; onFocus: () => void; focused: boolean; locked: boolean; mode: Mode;
}) {
  const { t } = useTranslation();
  const { t: th, accent } = useTheme();
  // an unfinished line is described, never marked wrong: no error colour anywhere on this screen
  const note = parsed.ok ? words : parsed.code === 'empty' ? t('logic.empty') : parsed.code === 'too-many-letters' ? t('logic.tooMany') : t('logic.unfinished');
  return (
    <View style={{ marginBottom: 8 }}>
      {locked ? (
        // the free example is something to read, so it is drawn as text on a dashed box, not as a field that will not type
        <View accessibilityLabel={`${label}: ${value}`} style={{ minHeight: geometry.hit, justifyContent: 'center', borderWidth: geometry.borderThin, borderStyle: 'dashed', borderColor: th.border, paddingHorizontal: 10, paddingVertical: 6 }}>
          <Text style={[SYM, { fontSize: 20, color: th.ink }]}>{value}</Text>
        </View>
      ) : (
      <TextInput
        value={value}
        onChangeText={(x) => onChange(prettify(x))}
        onFocus={onFocus}
        editable={!locked}
        autoCorrect={false}
        autoCapitalize="none"
        spellCheck={false}
        accessibilityLabel={label}
        style={[SYM, {
          minHeight: geometry.hit, fontSize: 20, color: th.ink, backgroundColor: th.surface,
          borderWidth: geometry.border, borderColor: focused && !locked ? accent : th.border,
          paddingHorizontal: 10, paddingVertical: 6,
        }]}
      />
      )}
      {note ? <Text variant={mode.calm ? 'body' : 'small'} tone="soft" style={{ marginTop: 3 }}>{note}</Text> : null}
    </View>
  );
}

/** The truth table. Lit rows are the ones the verdict rests on; the rest are plain. */
function Table({ head, rows, lit, mode }: { head: string[]; rows: boolean[][]; lit: ReadonlySet<number>; mode: Mode }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const [all, setAll] = useState(false);
  // study, or a wide table: T and F. Otherwise the words.
  const short = (mode.space === 'study' && !mode.calm) || head.length > 6;
  const cell = (v: boolean) => t(short ? (v ? 'logic.t' : 'logic.f') : v ? 'logic.true' : 'logic.false');
  // calm view: only the rows that matter at first; the rest are one tap away
  const hideable = mode.calm && lit.size > 0 && lit.size < rows.length;
  const shown = rows.map((r, i) => ({ r, i })).filter(({ i }) => !hideable || all || lit.has(i));
  const B = geometry.borderThin;
  return (
    <View style={{ marginBottom: 8 }}>
      <View accessibilityRole="none" style={{ borderWidth: B, borderColor: th.border, backgroundColor: th.surface }}>
        <View style={{ flexDirection: 'row', borderBottomWidth: B, borderColor: th.border }}>
          {head.map((h, j) => (
            <View key={j} style={{ flex: 1, paddingVertical: 5, alignItems: 'center', borderStartWidth: j ? B : 0, borderColor: th.border }}>
              <Text variant="small" style={SYM} numberOfLines={1}>{h}</Text>
            </View>
          ))}
        </View>
        {shown.map(({ r, i }, n) => {
          const on = lit.has(i);
          return (
            // the light comes up with one settle spring (see LitRow); with motion off it is simply on or off
            <LitRow key={i} on={on} color={palette.blueFill} style={{ flexDirection: 'row', borderTopWidth: n ? B : 0, borderColor: th.border }} accessibilityLabel={head.map((h, j) => `${h} ${cell(r[j])}`).join(', ')}>
              <OnFill.Provider value={on}>
                {r.map((v, j) => (
                  <View key={j} style={{ flex: 1, paddingVertical: 5, alignItems: 'center', borderStartWidth: j ? B : 0, borderColor: th.border }}>
                    <Text variant="small" style={on ? { fontFamily: 'CourierPrime_700Bold' } : MONO}>{cell(v)}</Text>
                  </View>
                ))}
              </OnFill.Provider>
            </LitRow>
          );
        })}
      </View>
      {hideable ? (
        <Press onPress={() => setAll(!all)} accessibilityRole="button" style={{ minHeight: geometry.hit, justifyContent: 'center', alignItems: 'center' }}>
          <Text variant="small" tone="accent">{t(all ? 'logic.showLit' : 'logic.showAll')}</Text>
        </Press>
      ) : null}
    </View>
  );
}

function SymbolStrip({ onKey, onErase }: { onKey: (s: string) => void; onErase: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ marginBottom: 12 }}>
      {[STRIP.slice(0, 5), STRIP.slice(5)].map((keys, i) => (
        <View key={i} style={{ flexDirection: 'row', height: 52, marginHorizontal: -4, direction: 'ltr' }}>
          {keys.map((k) => (
            <Key key={k} label={k} kind={/[a-z]/.test(k) ? 'num' : 'op'} onPress={() => onKey(k)} accessibilityLabel={k} labelStyle={SYM} />
          ))}
          {i === 1 ? <Key label="⌫" kind="ghost" onPress={onErase} accessibilityLabel={t('logic.erase')} labelStyle={SYM} /> : null}
        </View>
      ))}
    </View>
  );
}

/**
 * Shown right under the verdict when logic is not unlocked. It shows the free example that canOpenTask allows (the
 * "check an argument" task), says it is free to step through, and offers the one way to write your own.
 */
function Locked() {
  const { t } = useTranslation();
  const { fill, t: th } = useTheme();
  const freeTask = TASKS.find((x) => x.id === 'check-argument');
  const example = freeTask && canOpenTask(freeTask, false) ? t(freeTask.exampleKey) : null;
  return (
    <Card fill={fill} style={{ paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12 }}>
      <Text variant="bodyBold">{t('logic.locked.title')}</Text>
      {example ? (
        <View accessibilityLabel={example} style={{ borderWidth: geometry.borderThin, borderStyle: 'dashed', borderColor: th.border, paddingHorizontal: 10, paddingVertical: 6, marginVertical: 6 }}>
          <Text style={[SYM, { fontSize: 18, color: th.ink }]}>{example}</Text>
        </View>
      ) : null}
      <Text variant="small" tone="soft">{t('logic.locked.try')}</Text>
      <Text variant="small" tone="soft">{t('logic.locked.body')}</Text>
      {/* full width, so the label has room in every language */}
      <View style={{ height: 48, marginTop: 8 }}>
        <Key kind="primary" label={t('logic.locked.cta')} onPress={() => router.push('/paywall')} style={{ margin: 0 }} />
      </View>
    </Card>
  );
}

function Argument({ seed, locked }: { seed: Seed; locked: boolean }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const mode = useMode();
  const words = useWords();
  const [premises, setPremises] = useState(seed.premises);
  const [conclusion, setConclusion] = useState(seed.conclusion);
  const [names, setNames] = useState<Record<string, string>>(() => ({ p: t('logic.sample.p'), q: t('logic.sample.q'), r: t('logic.sample.r') }));
  // which line the symbol keys write into: 0..n-1 the starting lines, n the last line
  const [focus, setFocus] = useState(premises.length);
  // bumped when an example is chosen, so the flow plays again from the start
  const [playKey, setPlayKey] = useState(0);

  const parsedP = premises.map(read);
  const parsedC = read(conclusion);
  const good = [...parsedP, parsedC].flatMap((r) => (r.ok ? [r.formula] : []));
  const letters = lettersOf(good);
  const complete = parsedP.every((r) => r.ok) && parsedC.ok;
  const result = complete ? checkArgument(parsedP.map((r) => (r as { formula: Formula }).formula), (parsedC as { formula: Formula }).formula) : null;
  const nameOf = (l: string) => names[l]?.trim() || l;
  const say = (r: ParseResult) => (r.ok ? sayFormula(r.formula, nameOf, words) : null);

  const edit = (i: number, text: string) => (i === premises.length ? setConclusion(text) : setPremises((p) => p.map((x, j) => (j === i ? text : x))));
  const current = focus === premises.length ? conclusion : premises[focus] ?? '';
  const typeKey = (s: string) => edit(focus, appendSymbol(current, s));
  const erase = () => edit(focus, eraseSymbol(current));
  const loadExample = (text: string) => {
    const split = splitArgument(text);
    if (split.conclusion === null) return;
    setPremises(split.premises);
    setConclusion(split.conclusion);
    setFocus(split.premises.length);
    setPlayKey((k) => k + 1);
  };

  const verdict = result ? t(result.valid ? 'logic.follows' : 'logic.notFollows') : '';
  const formName = result?.form ? t(`logic.form.${result.form}.name`) : null;
  const share: ShareCard | null = result ? {
    tool: 'discrete',
    title: t('logic.argument'),
    symbols: true,
    lines: [
      ...parsedP.map((r) => ({ value: formatFormula((r as { formula: Formula }).formula) })),
      { label: t('logic.so'), value: formatFormula((parsedC as { formula: Formula }).formula) },
      { value: verdict, big: true },
    ],
    note: formName ? `${t(result.valid ? 'logic.rule' : 'logic.slip')}: ${formName}` : undefined,
  } : null;

  const lit = new Set(result ? (result.valid ? result.supporting : result.counterexamples.slice(0, 1)) : []);
  const breaker: Env | null = result && !result.valid ? result.rows[result.counterexamples[0]].env : null;

  return (
    <>
      {/* the answer first, always in the same place, so the keys below never jump while a line is being typed */}
      <Card fill={result ? (result.valid ? palette.mint : palette.cream) : undefined} style={{ paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12, minHeight: 68, justifyContent: 'center' }}>
        {result ? (
          <>
            <Land on={verdict} style={{ alignSelf: 'flex-start', transformOrigin: 'left center' }}><Text variant="h2">{verdict}</Text></Land>
            {formName ? <Text variant="body">{t(result.valid ? 'logic.rule' : 'logic.slip')}: <Text variant="bodyBold">{formName}</Text></Text> : null}
          </>
        ) : (
          <Text variant="body" tone="soft">{t(complete ? 'logic.tooMany' : 'logic.waiting')}</Text>
        )}
      </Card>
      {locked ? <Locked /> : null}
      {letters.length ? (
        <Card fill={palette.cream} style={{ padding: 12, marginBottom: 12 }}>
          <Text variant="micro" tone="soft" style={{ marginBottom: 6 }}>{t('logic.letters')}</Text>
          {letters.map((l) => (
            <View key={l} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              <Text variant="h3" style={[SYM, { width: 28 }]}>{l}</Text>
              <TextInput
                value={names[l] ?? ''}
                onChangeText={(x) => setNames((n) => ({ ...n, [l]: x }))}
                placeholder={t('logic.letterHint', { letter: l })}
                placeholderTextColor={palette.inkSoft}
                accessibilityLabel={t('logic.letterHint', { letter: l })}
                style={[MONO, { flex: 1, minHeight: geometry.hit, fontSize: 16, color: palette.ink, backgroundColor: palette.paperLift, borderWidth: geometry.borderThin, borderColor: palette.ink, paddingHorizontal: 10, paddingVertical: 6 }]}
              />
            </View>
          ))}
        </Card>
      ) : null}

      <Card style={{ padding: 12, marginBottom: 12 }}>
        <Text variant="micro" tone="soft" style={{ marginBottom: 6 }}>{t('logic.premises')}</Text>
        {premises.map((p, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <LineField label={t('logic.line', { n: i + 1 })} value={p} parsed={parsedP[i]} words={say(parsedP[i])} onChange={(x) => edit(i, x)} onFocus={() => setFocus(i)} focused={focus === i} locked={locked} mode={mode} />
            </View>
            {!locked && premises.length > 1 ? (
              <Press onPress={() => { setPremises((x) => x.filter((_, j) => j !== i)); setFocus(premises.length - 1); }} accessibilityRole="button" accessibilityLabel={t('logic.removeLine', { n: i + 1 })} style={{ width: geometry.hit, height: geometry.hit, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="h3" tone="soft" style={SYM}>×</Text>
              </Press>
            ) : null}
          </View>
        ))}
        {!locked && premises.length < 5 ? (
          <Press onPress={() => { setPremises((x) => [...x, '']); setFocus(premises.length); }} accessibilityRole="button" style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
            <Text variant="small" tone="accent">+ {t('logic.addLine')}</Text>
          </Press>
        ) : null}
        <View style={{ height: geometry.border, backgroundColor: th.border, marginVertical: 6 }} />
        <Text variant="micro" tone="soft" style={{ marginBottom: 6 }}>{t('logic.so')}</Text>
        <LineField label={t('logic.lastLine')} value={conclusion} parsed={parsedC} words={say(parsedC)} onChange={(x) => edit(premises.length, x)} onFocus={() => setFocus(premises.length)} focused={focus === premises.length} locked={locked} mode={mode} />
      </Card>

      {!locked ? <SymbolStrip onKey={typeKey} onErase={erase} /> : null}

      {result ? (
        <>
          {/* neither verdict is "wrong": one colour says it holds, the other shows the case that breaks it */}
          <Card fill={result.valid ? palette.mint : palette.cream} style={{ padding: 14, marginBottom: 6 }}>
            {result.valid ? (
              <>
                {result.form ? <Text variant="bodyBold">{t(`logic.form.${result.form}.plain`)}</Text> : null}
                <Text variant="body" style={{ marginTop: result.form ? 8 : 0 }}>{t(result.supporting.length === 0 ? 'logic.whyNone' : result.supporting.length === 1 ? 'logic.whyOne' : 'logic.whyMany')}</Text>
              </>
            ) : (
              <>
                <Text variant="body">{t('logic.broken')}</Text>
                <View style={{ borderWidth: geometry.borderThin, borderStyle: 'dashed', borderColor: palette.ink, padding: 8, marginVertical: 8 }}>
                  {result.letters.map((l) => (
                    <Text key={l} variant="body">{t('logic.case', { name: nameOf(l), value: '' }).trimEnd()} <Text variant="bodyBold">{t(breaker![l] ? 'logic.true' : 'logic.false')}</Text></Text>
                  ))}
                </View>
                {result.form ? <Text variant="bodyBold">{t(`logic.form.${result.form}.plain`)}</Text> : null}
              </>
            )}
          </Card>
          <View style={{ alignItems: 'flex-end' }}><ShareLink card={share} /></View>
          <Flow
            check={result}
            premises={parsedP.map((r) => (r as { formula: Formula }).formula)}
            conclusion={(parsedC as { formula: Formula }).formula}
            nameOf={nameOf}
            say={(f) => sayFormula(f, nameOf, words)}
            playKey={playKey}
            onExample={locked ? undefined : loadExample}
          />
          <Table
            head={[...result.letters, ...premises.map((_, i) => t('logic.line', { n: i + 1 })), t('logic.so')]}
            rows={result.rows.map((r) => [...result.letters.map((l) => r.env[l]), ...r.premises, r.conclusion])}
            lit={lit}
            mode={mode}
          />
          <Text variant="script" tone="accent" style={{ textAlign: 'center', marginBottom: 4 }}>
            {t(!result.valid ? 'logic.litBreak' : result.supporting.length === 0 ? 'logic.litNone' : result.supporting.length === 1 ? 'logic.litOne' : 'logic.litMany')}
          </Text>
          <Text variant="micro" tone="soft" style={{ textAlign: 'center', marginBottom: 12 }}>{t('logic.checked', { n: result.rows.length })}</Text>
        </>
      ) : null}
    </>
  );
}

function TruthTableTab({ seed }: { seed: Seed }) {
  const { t } = useTranslation();
  const mode = useMode();
  const words = useWords();
  const [text, setText] = useState(seed.premises[0] ?? '');
  const parsed = read(text);
  const table = parsed.ok ? truthTable(parsed.formula) : null;
  const typeKey = (s: string) => setText((cur) => appendSymbol(cur, s));
  const kindFill = { always: palette.mint, never: palette.cream, sometimes: palette.blueFill } as const;
  return (
    <>
      <Card style={{ padding: 12, marginBottom: 12 }}>
        <Text variant="micro" tone="soft" style={{ marginBottom: 6 }}>{t('logic.formula')}</Text>
        <LineField label={t('logic.formula')} value={text} parsed={parsed} words={parsed.ok ? sayFormula(parsed.formula, (l) => l, words) : null} onChange={setText} onFocus={() => {}} focused locked={false} mode={mode} />
      </Card>
      <SymbolStrip onKey={typeKey} onErase={() => setText(eraseSymbol)} />
      {table ? (
        <>
          <Card fill={kindFill[table.kind]} style={{ padding: 14, marginBottom: 10 }}>
            <Text variant="h2">{t(`logic.kind.${table.kind}`)}</Text>
            <Text variant="body" style={{ marginTop: 4 }}>{t(`logic.kindSub.${table.kind}`, { n: table.trueCount, total: table.rows.length })}</Text>
          </Card>
          <Table
            head={[...table.letters, formatFormula((parsed as { formula: Formula }).formula)].map((h, j, a) => (j === a.length - 1 && h.length > 9 ? t('logic.result') : h))}
            rows={table.rows.map((r) => [...table.letters.map((l) => r.env[l]), r.value])}
            lit={new Set(table.kind === 'sometimes' ? table.rows.flatMap((r, i) => (r.value ? [i] : [])) : [])}
            mode={{ ...mode, calm: false }}
          />
          <Text variant="micro" tone="soft" style={{ textAlign: 'center', marginBottom: 12 }}>{t('logic.checked', { n: table.rows.length })}</Text>
        </>
      ) : null}
    </>
  );
}

function Discrete() {
  const { t } = useTranslation();
  const isPro = usePro((s) => s.isPro);
  const examples = getModule('discrete').examples;
  const seedOf = (index: number, n: number): Seed => {
    const split = splitArgument(t(examples[index] ?? examples[0]));
    return split.conclusion === null
      ? { n, tab: 'table', premises: split.premises, conclusion: '' }
      : { n, tab: 'argument', premises: split.premises, conclusion: split.conclusion };
  };
  const [seed, setSeed] = useState<Seed>(() => seedOf(Math.min(2, Math.max(0, shotNum('ex', 0))), 0));
  const [tab, setTab] = useState<Tab>(() => shotEnum('tab', ['argument', 'table', 'simplify', 'sets'] as const, seed.tab));
  // without Pro the screen stays on its first example, which is fully worked and free to read
  const locked = !isPro;
  // always handed to the header, so a task chosen on Home is used up here and cannot fire on a later visit
  const applyExample = (e: ModuleExample) => {
    if (locked) return;
    const next = seedOf(e.index, seed.n + 1);
    setSeed(next);
    setTab(next.tab);
  };
  const first = seedOf(0, 0);
  const switchTab = (next: Tab) => {
    Keyboard.dismiss();
    setTab(next);
  };
  const forArgument = seed.tab === 'argument' ? seed : { ...first, n: seed.n };
  const forTable = seed.tab === 'table' ? seed : { ...seedOf(1, seed.n), n: seed.n };
  return (
    <Screen title={t('logic.title')} moduleId="discrete" onExample={applyExample}>
      {locked ? null : (
        <Row style={{ marginBottom: 8 }}>
          <Pill label={t('logic.argument')} selected={tab === 'argument'} onPress={() => switchTab('argument')} />
          <Pill label={t('logic.table')} selected={tab === 'table'} onPress={() => switchTab('table')} />
          <Pill label={t('logic.simplify')} selected={tab === 'simplify'} onPress={() => switchTab('simplify')} />
          <Pill label={t('logic.sets')} selected={tab === 'sets'} onPress={() => switchTab('sets')} />
        </Row>
      )}
      {/* The argument stays mounted while the table is shown, so typed premises and the conclusion survive a tab switch. */}
      <View style={{ display: locked || tab === 'argument' ? 'flex' : 'none' }}>
        <Argument key={`a${forArgument.n}`} seed={locked ? first : forArgument} locked={locked} />
      </View>
      {locked || tab !== 'table' ? null : <TruthTableTab key={`t${forTable.n}`} seed={forTable} />}
      {locked || tab !== 'simplify' ? null : <Enter key="simplify"><SimplifyTab initial="(p ∧ q) ∨ (p ∧ ¬q) ∨ (¬p ∧ q)" /></Enter>}
      {locked || tab !== 'sets' ? null : <Enter key="sets"><SetsTab /></Enter>}
    </Screen>
  );
}

export default withTool('discrete', Discrete);
