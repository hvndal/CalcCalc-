import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { formatFormula, type ArgumentCheck, type ArgumentForm, type Env, type Formula } from '../engine';
import { geometry, motion, palette } from '../design/tokens';
import { feel } from '../feel/feel';
import {
  buildFlow, caseStatus, EXAMPLE_ORDER, flowView, FORM_EXAMPLES, formRoles, initialEnv, rowIndexOf, STEP_DWELL_MS,
  STEP_TRAVEL_MS, stepOnTap, type CaseStatus,
} from '../features/flow';
import { Card } from './Card';
import { useMotionMode } from './Motion';
import { Pill } from './Pill';
import { OnFill, Text } from './Text';
import { useTheme } from './theme';
import { useLatest } from './useLatest';

const SYM = { fontFamily: 'JetBrainsMono_700Bold' } as const;
const MONO = { fontFamily: 'CourierPrime_400Regular' } as const;
const SHADOW = geometry.shadow.card;
const PIP = 14; // the small ring on each card that the token sits in
const TOKEN = 20;
const SLOT_X = 10 + PIP / 2; // from a card's left edge to the middle of its ring

const springOf = (s: { mass: number; stiffness: number; damping: number }) => ({ mass: s.mass, stiffness: s.stiffness, damping: s.damping });

/**
 * A truth-table row that can light up. The light is a fill laid under the cells that comes up with one settle spring
 * (tier 2), so a row never snaps. With motion off the fill is simply there or not.
 */
export function LitRow({ on, color, style, accessibilityLabel, children }: { on: boolean; color: string; style?: StyleProp<ViewStyle>; accessibilityLabel?: string; children: React.ReactNode }) {
  const mode = useMotionMode();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    const to = on ? 1 : 0;
    v.set(mode === 'full' ? withSpring(to, springOf(motion.settle)) : to);
  }, [on, mode, v]);
  const fill = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(v.get(), 0), 1) }));
  return (
    <View style={style} accessibilityLabel={accessibilityLabel}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color }, fill]} />
      {children}
    </View>
  );
}

/** A card landing: it arrives a little small and settles with the tell spring (tier 3). Motion off: just there. */
function Land({ on, children }: { on: boolean; children: React.ReactNode }) {
  const mode = useMotionMode();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.set(on ? (mode === 'full' ? withSpring(1, springOf(motion.tell)) : 1) : 0);
  }, [on, mode, v]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 0.93 + 0.07 * v.get() }] }));
  return <Animated.View style={a}>{children}</Animated.View>;
}

/** The fork a slip arrives at: one road in, two roads out. */
function Fork({ color }: { color: string }) {
  return (
    <Svg width={30} height={26} viewBox="0 0 30 26" accessibilityElementsHidden importantForAccessibility="no">
      <Path d="M15 0 V11 M15 11 L4 26 M15 11 L26 26" stroke={color} strokeWidth={3} strokeLinecap="square" fill="none" />
    </Svg>
  );
}

interface Spot { cx: number; cy: number }

interface Props {
  check: ArgumentCheck;
  premises: readonly Formula[];
  conclusion: Formula;
  /** What the person calls a letter ("it rains"), or the letter itself. */
  nameOf: (letter: string) => string;
  /** A formula as a sentence in the person's own words. */
  say: (f: Formula) => string | null;
  /** Bump this to run the flow from the start (an example was chosen). It also runs once when the screen opens. */
  playKey: number;
  /** One-tap examples, one per form. Left out where the lines cannot be changed. */
  onExample?: (text: string) => void;
}

/**
 * The picture of why an argument follows, or does not. Starting lines are paper cards; a token travels from line to
 * line and arrives at the last line, which stays dashed until it arrives. A slip ends at a fork and a case that breaks
 * it. Under it: one plain sentence, the rule's name in the margin, a small truth table, and a "change one thing" probe.
 *
 * Motion (tier 3): the token travels about 200 ms a step; a tap steps it on at once and never waits. Reduce Motion and
 * calm show a numbered list of the same steps. A screenshot build shows the cards at their end state. In every mode the
 * end state is the same: all lines shown, the answer landed, the right rows lit.
 */
export function Flow({ check, premises, conclusion, nameOf, say, playKey, onExample }: Props) {
  const { t } = useTranslation();
  const { t: th, accent } = useTheme();
  const mode = useMotionMode();
  const view = flowView(mode);
  const plan = useMemo(() => buildFlow(check, premises.length), [check, premises.length]);
  const sig = `${premises.map(formatFormula).join(',')}∴${formatFormula(conclusion)}`;

  // ---- the token's walk
  // The walk restarts from 0 whenever the replay key or the motion view changes. That reset happens while rendering (not in
  // an effect) so the effect below only has to start the timers.
  const runId = `${playKey}:${view}`;
  const [walk, setWalk] = useState({ runId, sig, step: view === 'animated' ? 0 : plan.last });
  if (walk.runId !== runId) setWalk({ runId, sig, step: view === 'animated' ? 0 : plan.last });
  // editing the lines changes the picture but does not replay it: the token goes straight to the end. A replay (an example
  // was chosen, so the lines AND playKey change together) is handled above and wins.
  else if (walk.sig !== sig) setWalk({ runId, sig, step: plan.last });
  const step = walk.step;
  const setStep = (n: number) => setWalk((w) => ({ ...w, step: n }));
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const getLast = useLatest(plan.last);
  const arrive = (s: number) => { if (s >= getLast()) feel(plan.valid ? 'land' : 'select'); };
  const schedule = () => {
    clear();
    for (let k = 1; k <= getLast(); k += 1) {
      timers.current.push(setTimeout(() => { setStep(k); arrive(k); }, k * STEP_DWELL_MS));
    }
  };
  const play = () => { setStep(0); schedule(); };
  // editing the lines also drops any running walk and the "change one thing" probe
  const placed = useRef(false);
  const firstSig = useRef(true);
  const [flips, setFlips] = useState<Env>({});
  const [probed, setProbed] = useState(false);
  useEffect(() => {
    if (firstSig.current) { firstSig.current = false; return; }
    clear();
    setFlips({});
    setProbed(false);
    placed.current = false;
  }, [sig]);
  // run from the start when the screen opens and whenever an example is chosen; with motion off go straight to the end
  useEffect(() => {
    if (view === 'animated') schedule(); else clear(); // with motion off the walk is already at its end (see `shown`)
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playKey, view]);
  const shown = view === 'animated' ? Math.min(step, plan.last) : plan.last;
  const tap = () => {
    if (view !== 'animated') return; // a screenshot build holds still
    clear();
    const next = stepOnTap(shown, plan.last);
    if (next.replay) { feel('select'); play(); return; }
    setStep(next.step);
    if (next.step >= plan.last) arrive(next.step); else feel('select');
  };

  // ---- where the cards are, and the token
  const [spots, setSpots] = useState<Record<number, Spot>>({});
  const at = (i: number) => (e: { nativeEvent: { layout: { x: number; y: number; width: number; height: number } } }) => {
    const { x, y, height } = e.nativeEvent.layout;
    const next = { cx: x + SLOT_X, cy: y + (height - SHADOW) / 2 };
    setSpots((s) => (s[i] && Math.abs(s[i].cx - next.cx) < 0.5 && Math.abs(s[i].cy - next.cy) < 0.5 ? s : { ...s, [i]: next }));
  };
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const target = spots[shown];
  useEffect(() => {
    if (!target) return;
    const x = target.cx - TOKEN / 2;
    const y = target.cy - TOKEN / 2;
    if (view === 'animated' && placed.current) {
      const cfg = { duration: STEP_TRAVEL_MS, easing: Easing.out(Easing.cubic) };
      tx.set(withTiming(x, cfg));
      ty.set(withTiming(y, cfg));
    } else {
      tx.set(x);
      ty.set(y);
      placed.current = true;
    }
  }, [target, view, tx, ty]);
  const tokenStyle = useAnimatedStyle(() => ({ transform: [{ translateX: tx.get() }, { translateY: ty.get() }] }));

  // ---- change one thing
  const base = useMemo(() => initialEnv(check), [check]);
  const env: Env = { ...base, ...flips };
  const envRow = rowIndexOf(check, env);
  const status: CaseStatus = envRow >= 0 ? caseStatus(check.rows[envRow]) : 'idle';
  const flip = (l: string) => {
    setProbed(true);
    setFlips((f) => ({ ...f, [l]: !(f[l] ?? base[l]) }));
  };

  const arrived = shown >= plan.last;
  const litOn = arrived;
  const roles = formRoles(plan.form, premises, conclusion);
  const roleText = (f: Formula) => (f.k === 'var' ? nameOf(f.name) : formatFormula(f));
  const caption = t(plan.captionKey, roles ? { a: roleText(roles.a), b: roleText(roles.b), c: roles.c ? roleText(roles.c) : '' } : {});
  const formName = plan.form ? t(`logic.form.${plan.form}.name`) : null;
  const valueWord = (v: boolean) => t(v ? 'logic.true' : 'logic.false');
  const probeRow = probed && envRow >= 0 ? check.rows[envRow] : null;
  const breaker = plan.breakRow !== null ? check.rows[plan.breakRow].env : null;

  const stepLabel = t(arrived ? 'logic.flow.replay' : 'logic.flow.next');

  /** One card on the walk. `i` is its step. */
  const node = (i: number, label: string, f: Formula, truth: boolean | undefined, opts: { solid: boolean; fill?: string; lift?: boolean }) => {
    const words = say(f);
    const body = (
      <View style={{ paddingVertical: 10, paddingRight: 12, paddingLeft: SLOT_X * 2 + 12 }}>
        <Text variant="micro" tone="soft">{label}</Text>
        <Text variant="h3" style={[SYM, { marginTop: 2 }]}>{formatFormula(f)}</Text>
        {words ? <Text variant="small" tone="soft" style={{ marginTop: 2 }}>{words}</Text> : null}
        {truth !== undefined ? <Text variant="micro" style={{ marginTop: 4 }}>{valueWord(truth)}</Text> : null}
      </View>
    );
    return (
      <View key={i} onLayout={at(i)} style={{ flexGrow: 1, flexBasis: 150, minWidth: 150 }}>
        {opts.solid ? (
          <Land on>
            <Card fill={opts.fill} lift={opts.lift} accessible accessibilityLabel={`${label}: ${formatFormula(f)}${words ? `, ${words}` : ''}`}>
              {body}
              <View pointerEvents="none" style={{ position: 'absolute', left: 10, top: '50%', marginTop: -PIP / 2, width: PIP, height: PIP, borderRadius: PIP / 2, borderWidth: geometry.borderThin, borderColor: th.border }} />
            </Card>
          </Land>
        ) : (
          <View style={{ marginRight: SHADOW, marginBottom: SHADOW }} accessible accessibilityLabel={`${label}: ${formatFormula(f)}, ${t('logic.flow.notShown')}`}>
            <View style={{ borderWidth: geometry.border, borderStyle: 'dashed', borderColor: th.border, opacity: 0.8 }}>
              {body}
              <View pointerEvents="none" style={{ position: 'absolute', left: 10, top: '50%', marginTop: -PIP / 2, width: PIP, height: PIP, borderRadius: PIP / 2, borderWidth: geometry.borderThin, borderStyle: 'dashed', borderColor: th.border }} />
            </View>
          </View>
        )}
      </View>
    );
  };

  const premiseNodes = premises.map((p, i) => node(i, t('logic.line', { n: i + 1 }), p, probeRow?.premises[i], { solid: true, lift: view === 'animated' && shown === i, fill: undefined }));

  // ---- the table: only the rows that matter, plus the case being probed
  const lit = new Map(plan.lit.map((r) => [r.index, r.tone] as const));
  const rowsShown = check.rows.map((r, i) => ({ r, i })).filter(({ i }) => check.rows.length <= 8 || lit.has(i) || i === envRow);
  const B = geometry.borderThin;
  const cellWord = (v: boolean) => t(v ? 'logic.t' : 'logic.f');
  const head = [...check.letters, t('logic.so')];

  const statusFill = status === 'holds' ? palette.mint : status === 'breaks' ? palette.coral : palette.cream;

  return (
    <View style={{ marginBottom: 12 }}>
      <Text variant="micro" tone="soft" style={{ marginBottom: 6 }}>{t('logic.flow.title')}</Text>

      {view === 'list' ? (
        // Reduce Motion / calm: the same steps as a numbered list, nothing moves
        <Card style={{ padding: 12, marginBottom: 12 }} accessibilityRole="list">
          {premises.map((p, i) => (
            <Text key={i} variant="body" style={{ marginBottom: 6 }}>{i + 1}. {t('logic.line', { n: i + 1 })}: <Text variant="bodyBold" style={SYM}>{formatFormula(p)}</Text>{say(p) ? ` (${say(p)})` : ''}</Text>
          ))}
          <Text variant="body">
            {premises.length + 1}. {plan.valid ? t('logic.so') : t('logic.flow.fork')}: <Text variant="bodyBold" style={SYM}>{formatFormula(conclusion)}</Text>
          </Text>
        </Card>
      ) : (
        <Pressable
          onPress={tap}
          accessibilityRole="button"
          accessibilityLabel={stepLabel}
          accessibilityHint={t('logic.flow.title')}
          style={{ marginBottom: 6 }}
        >
          <View style={{ position: 'relative' }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>{premiseNodes}</View>
            {plan.valid ? (
              <View style={{ marginTop: 4 }}>
                {node(plan.last, t('logic.so'), conclusion, probeRow?.conclusion, { solid: arrived, fill: palette.mint })}
              </View>
            ) : (
              <View>
                <View onLayout={at(plan.last)} style={{ alignItems: 'center', paddingTop: 2, paddingBottom: 6 }}>
                  <Fork color={th.border} />
                  <Text variant="small" tone="soft">{t('logic.flow.fork')}</Text>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>
                  <View style={{ flexGrow: 1, flexBasis: 150, minWidth: 150 }}>
                    <View style={{ marginRight: SHADOW, marginBottom: SHADOW }} accessible accessibilityLabel={`${t('logic.so')}: ${formatFormula(conclusion)}, ${t('logic.flow.notForced')}`}>
                      <View style={{ borderWidth: geometry.border, borderStyle: 'dashed', borderColor: th.border, padding: 10 }}>
                        <Text variant="micro" tone="soft">{t('logic.so')} · {t('logic.flow.notForced')}</Text>
                        <Text variant="h3" style={[SYM, { marginTop: 2 }]}>{formatFormula(conclusion)}</Text>
                      </View>
                    </View>
                  </View>
                  <View style={{ flexGrow: 1, flexBasis: 150, minWidth: 150, opacity: arrived ? 1 : 0.35 }}>
                    <Land on={arrived}>
                      <Card fill={palette.coral} accessible accessibilityLabel={t('logic.flow.breaks')} style={{ padding: 10 }}>
                        <Text variant="bodyBold">{t('logic.flow.breaks')}</Text>
                        {breaker ? check.letters.map((l) => (
                          <Text key={l} variant="small">{nameOf(l)}: <Text variant="small" style={{ fontFamily: 'CourierPrime_700Bold' }}>{valueWord(breaker[l])}</Text></Text>
                        )) : null}
                      </Card>
                    </Land>
                  </View>
                </View>
              </View>
            )}
            {view === 'animated' && target ? (
              <Animated.View
                pointerEvents="none"
                style={[{ position: 'absolute', left: 0, top: 0, width: TOKEN, height: TOKEN, borderRadius: TOKEN / 2, backgroundColor: accent, borderWidth: geometry.border, borderColor: th.border }, tokenStyle]}
              />
            ) : null}
          </View>
          <Text variant="micro" tone="soft" style={{ textAlign: 'center', marginTop: 2 }}>{stepLabel}</Text>
        </Pressable>
      )}

      {/* the reason, in one line, and the rule's name in the margin */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8, columnGap: 10 }}>
        <Text variant="body" style={{ flex: 1 }}>{caption}</Text>
        {formName ? (
          <Text variant="script" tone="accent" style={{ maxWidth: '38%', textAlign: 'right', transform: [{ rotate: '-3deg' }] }}>
            {formName}
          </Text>
        ) : null}
      </View>
      {plan.nearest ? (
        <Text variant="small" tone="soft" style={{ marginBottom: 8 }}>{t('logic.flow.nearest', { name: t(`logic.form.${plan.nearest}.name`) })}</Text>
      ) : null}

      {/* the small table: lit rows only hold the argument up (blue) or break it (coral) */}
      <View style={{ borderWidth: B, borderColor: th.border, backgroundColor: th.surface, marginBottom: 4 }} accessible={false}>
        <View style={{ flexDirection: 'row', borderBottomWidth: B, borderColor: th.border }}>
          {head.map((h, j) => (
            <View key={j} style={{ flex: 1, paddingVertical: 4, alignItems: 'center', borderStartWidth: j ? B : 0, borderColor: th.border }}>
              <Text variant="small" style={SYM} numberOfLines={1}>{h}</Text>
            </View>
          ))}
        </View>
        {rowsShown.map(({ r, i }, n) => {
          const tone = lit.get(i);
          const on = !!tone && litOn;
          const mine = i === envRow;
          const cells = [...check.letters.map((l) => r.env[l]), r.conclusion];
          return (
            <LitRow
              key={i}
              on={on}
              color={tone === 'break' ? palette.coral : palette.blueFill}
              style={{ flexDirection: 'row', borderTopWidth: n ? B : 0, borderColor: th.border, borderLeftWidth: 3, borderLeftColor: mine ? accent : 'transparent' }}
            >
              <OnFill.Provider value={on}>
                {cells.map((v, j) => (
                  <View key={j} accessibilityLabel={`${head[j]} ${valueWord(v)}`} style={{ flex: 1, paddingVertical: 4, alignItems: 'center', borderStartWidth: j ? B : 0, borderColor: th.border }}>
                    <Text variant="small" style={on ? { fontFamily: 'CourierPrime_700Bold' } : MONO}>{cellWord(v)}</Text>
                  </View>
                ))}
              </OnFill.Provider>
            </LitRow>
          );
        })}
      </View>
      <Text variant="micro" tone="soft" style={{ marginBottom: 12 }}>
        {t(plan.valid ? 'logic.flow.tableValid' : 'logic.flow.tableBreak')}
      </Text>

      {/* change one thing: turn a letter over and see whether the last line still holds */}
      <Card style={{ padding: 12, marginBottom: 12 }}>
        <Text variant="bodyBold">{t('logic.flow.change')}</Text>
        <Text variant="small" tone="soft" style={{ marginBottom: 6 }}>{t('logic.flow.changeHint')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 }}>
          {check.letters.map((l) => (
            <Pill
              key={l}
              label={`${nameOf(l)}: ${valueWord(!!env[l])}`}
              selected={!!env[l]}
              onPress={() => flip(l)}
              accessibilityLabel={t('logic.flow.flip', { name: nameOf(l), value: valueWord(!env[l]) })}
            />
          ))}
        </View>
        <Card fill={statusFill} style={{ padding: 10, marginTop: 8 }} accessibilityLiveRegion="polite">
          <Text variant="small">{t(`logic.flow.status.${status}`)}</Text>
        </Card>
      </Card>

      {onExample ? (
        <View>
          <Text variant="micro" tone="soft" style={{ marginBottom: 4 }}>{t('logic.flow.try')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 }}>
            {EXAMPLE_ORDER.map((form: ArgumentForm) => (
              <Pill
                key={form}
                label={t(`logic.form.${form}.name`)}
                selected={plan.form === form}
                onPress={() => onExample(FORM_EXAMPLES[form])}
                accessibilityLabel={`${t('logic.flow.try')}: ${t(`logic.form.${form}.name`)}`}
              />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}
