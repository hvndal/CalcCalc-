import React, { useEffect, useMemo, useState } from 'react';
import { Image, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../src/state/settings';
import { usePro } from '../src/state/pro';
import { purchases } from '../src/entitlements/purchases';
import type { PlanOffer } from '../src/entitlements/types';
import { geometry, motion, palette } from '../src/design/tokens';
import { availableByGroup, availableModules, getModule, type ModuleDef, type ModuleId } from '../src/modules/registry';
import { canOpenTask, MONEY_TARGET, openTasks, search, type TaskDef } from '../src/modules/tasks';
import { exampleIndexOf, setPendingExample, setPendingMoneyTarget } from '../src/modules/pending';
import { isRtl } from '../src/i18n/fontPolicy';
import { calmTasks, homeTools, spaceOf } from '../src/features/profile';
import { HOME_TABS, glyphNeedsSymbolFace, glyphOf, indicatorAt, indicatorTargets, isSpaceTab, plusTrial, tabTools, toolCount, type HomeTab, type TabFrame } from '../src/features/homeTabs';
import { shotStr } from '../src/shot/params';
import { Card, Enter, OnFill, Press, Text, toolFillOf, useMotionMode, useTheme } from '../src/ui';
import { CalmSwitch } from '../src/ui/CalmSwitch';
import { GlassChip, TouchGlass } from '../src/ui/Glass';
import { GradientFill, ScreenBackground } from '../src/ui/Gradient';
import { tile as tileGradient } from '../src/ui/gradientPlan';

/** The fill that stands for each tab: it is the colour of the sliding pill when that tab is chosen. */
const TAB_FILL: Record<HomeTab, string> = {
  everyday: palette.cream,
  study: palette.blueFill,
  kitchen: palette.peach,
  build: palette.sky,
};
/** Course symbols (∧ → ∫ ...) need the one face that has them all. */
const SYMBOLS = { fontFamily: 'JetBrainsMono_700Bold' } as const;
const SH = geometry.shadow.pill;

const DESK = require('../assets/art/desk.jpg');

/** One pill's shape: a hard shadow behind a bordered face. The face colour is given, or animated by the caller. */
function PillShape({ face, style }: { face: React.ReactNode; style?: object }) {
  const { t: th } = useTheme();
  return (
    <>
      <View pointerEvents="none" style={{ position: 'absolute', start: SH, top: SH, end: -SH, bottom: -SH, borderRadius: geometry.radius.pill, backgroundColor: th.shadow }} />
      <View pointerEvents="none" style={[{ position: 'absolute', start: 0, top: 0, end: 0, bottom: 0, borderRadius: geometry.radius.pill, borderWidth: geometry.border, borderColor: th.border, overflow: 'hidden' }, style]}>{face}</View>
    </>
  );
}

/** One space tab. It owns its touched state so a touch re-renders the tab, not the whole Home screen. */
function SpaceTab({ s, on, own, onPick }: { s: HomeTab; on: boolean; own: boolean; onPick: () => void }) {
  const { t } = useTranslation();
  const [touched, setTouched] = useState(false);
  return (
    <View style={{ minHeight: geometry.hit }}>
      {/* before the tabs are measured the chosen tab paints its own pill, so there is no blank frame */}
      {own ? <PillShape face={null} style={{ backgroundColor: TAB_FILL[s] }} /> : null}
      <Press
        kind="select"
        onPress={onPick}
        onPressIn={() => setTouched(true)}
        onPressOut={() => setTouched(false)}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={t(`home.space.${s}`)}
        accessibilityHint={t(`home.spaceHint.${s}`)}
        style={{ minHeight: geometry.hit, minWidth: geometry.hit, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' }}
      >
        <TouchGlass touched={touched} radius={geometry.radius.pill} />
        <OnFill.Provider value={on}>
          <Text variant="bodyBold" numberOfLines={1} style={{ fontSize: 14 }}>{t(`home.space.${s}`)}</Text>
        </OnFill.Provider>
      </Press>
    </View>
  );
}

/**
 * The four spaces as pills. The chosen pill is one layer under the labels that slides (and changes width and colour)
 * to the new tab with one settle spring (tier 2); with Reduce Motion, calm mode or a screenshot build it jumps. The
 * labels themselves never move. Everyday and Study are the two saved spaces; Kitchen and Build are views.
 */
function SpaceTabs({ tab, onPick }: { tab: HomeTab; onPick: (t: HomeTab) => void }) {
  const { t: th } = useTheme();
  const mode = useMotionMode();
  const [frames, setFrames] = useState<(TabFrame | undefined)[]>(() => HOME_TABS.map(() => undefined));
  const index = Math.max(0, HOME_TABS.indexOf(tab));
  const pos = useSharedValue(index);
  useEffect(() => {
    pos.set(mode === 'full' ? withSpring(index, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping }) : index);
  }, [index, mode, pos]);
  const { ready, xs, ws } = indicatorTargets(frames);
  const stops = HOME_TABS.map((_, i) => i);
  const fills = HOME_TABS.map((s) => TAB_FILL[s]);
  const place = useAnimatedStyle(() => {
    const a = indicatorAt(pos.get(), xs, ws);
    return { width: a.w, transform: [{ translateX: a.x }] };
  });
  const tint = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(pos.get(), stops, fills) }));
  const setFrame = (i: number) => (f: TabFrame) => setFrames((cur) => (cur[i] && cur[i]!.x === f.x && cur[i]!.w === f.w ? cur : cur.map((c, k) => (k === i ? f : c))));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerStyle={{ paddingEnd: SH + 2, paddingBottom: SH }}>
      <View style={{ height: geometry.hit }}>
        {ready ? HOME_TABS.map((s, i) => (
          <View key={`bg-${s}`} pointerEvents="none" style={{ position: 'absolute', left: frames[i]!.x, width: frames[i]!.w, top: 0, bottom: 0 }}>
            <PillShape face={null} style={{ backgroundColor: th.surface }} />
          </View>
        )) : null}
        {ready ? (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, bottom: 0 }, place]}>
            <PillShape face={<Animated.View style={[{ flex: 1 }, tint]} />} />
          </Animated.View>
        ) : null}
        <View style={{ flexDirection: 'row' }}>
          {HOME_TABS.map((s, i) => (
            <View key={s} onLayout={(e) => setFrame(i)({ x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width })} style={{ marginEnd: 8 }}>
              <SpaceTab s={s} on={s === tab} own={!ready && s === tab} onPick={() => onPick(s)} />
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

/** A tool tile like the Figma ones: a small square on the tool's soft gradient with its glyph. */
function GlyphTile({ id, fill, size = 44 }: { id: ModuleId; fill: string; size?: number }) {
  const { t: th } = useTheme();
  const g = glyphOf(id);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderWidth: geometry.border, borderColor: th.border, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: fill }}>
      <GradientFill spec={tileGradient(fill)} />
      <OnFill.Provider value>
        <Text variant="h3" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[{ paddingHorizontal: 2 }, glyphNeedsSymbolFace(g) ? SYMBOLS : null]}>{g}</Text>
      </OnFill.Provider>
    </View>
  );
}

interface RowProps {
  id: ModuleId;
  title: string;
  sub: string;
  fill: string;
  onPress: () => void;
  /** the calm view's bigger row */
  big?: boolean;
  /** shown as the "pro" tag */
  tag?: string | null;
  /** the symbols a course is about (Study) */
  strip?: readonly string[];
  label: string;
}

/** One tool, one row: 62 pt, a gradient glyph tile, name and one line, a chevron. The same row serves every list on Home. */
function ToolRow({ id, title, sub, fill, onPress, big, tag, strip, label }: RowProps) {
  const { t: th } = useTheme();
  const { i18n: rowI18n } = useTranslation();
  return (
    <Press sink accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ marginBottom: 4 }}>
      <Card style={{ minHeight: big ? 76 : 62, paddingHorizontal: 12, paddingVertical: big ? 12 : 8, flexDirection: 'row', alignItems: 'center' }}>
        <GlyphTile id={id} fill={fill} size={big ? 52 : 44} />
        <View style={{ flex: 1, marginStart: 12 }}>
          <Text variant="bodyBold" style={big ? { fontSize: 18, lineHeight: 24 } : undefined}>{title}</Text>
          <Text variant="small" tone="soft">{sub}</Text>
          {strip?.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {strip.map((x) => (
                <View key={x} style={{ borderWidth: geometry.borderThin, borderColor: th.border, paddingHorizontal: 6, paddingVertical: 1, marginEnd: 6, marginBottom: 2 }}>
                  <Text variant="micro" style={SYMBOLS}>{x}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
        {tag ? <Text variant="micro" tone="soft" style={{ marginStart: 8 }}>{tag}</Text> : null}
        <Text variant="h3" tone="soft" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ marginStart: 8, transform: [{ scaleX: isRtl(rowI18n.language) ? -1 : 1 }] }}>›</Text>
      </Card>
    </Press>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { t: th, fill } = useTheme();
  const onboarded = useSettings((s) => s.onboarded);
  const who = useSettings((s) => s.who);
  const level = useSettings((s) => s.level);
  const purposes = useSettings((s) => s.purposes);
  const chosenSpace = useSettings((s) => s.space);
  const assist = useSettings((s) => s.assist);
  const isPro = usePro((s) => s.isPro);
  const [query, setQuery] = useState(() => shotStr('q', ''));
  const [showAll, setShowAll] = useState(false);
  /** Kitchen or Build, when one of those views is chosen; null follows the saved space. Never saved. */
  const [view, setView] = useState<HomeTab | null>(null);
  const [offers, setOffers] = useState<PlanOffer[]>([]);
  const profile = useMemo(() => ({ who, level, purposes }), [who, level, purposes]);
  const hits = useMemo(() => (query.trim() ? search(query, t) : []), [query, t]);

  // The Plus card's trial line comes from the store's offers. Until they load (or if they never do) there is no trial text.
  useEffect(() => {
    if (isPro) return;
    let alive = true;
    purchases.getOffers().then((list) => { if (alive) setOffers(list); }).catch(() => {});
    return () => { alive = false; };
  }, [isPro]);

  if (!onboarded) return <Redirect href="/onboarding" />;

  const set = useSettings.getState().set;
  const space = spaceOf(profile, chosenSpace);
  const tab: HomeTab = view ?? space;
  const trial = plusTrial(offers);

  const openModule = (m: ModuleDef) => router.push(m.route as never);
  /** A locked tool: say which one on the paywall (it reads `module` and `name`), instead of opening a bare locked screen. */
  const openLocked = (m: ModuleDef) => router.push({ pathname: '/paywall', params: { module: m.id, name: t(m.titleKey) } } as never);
  const openTask = (task: TaskDef) => {
    const money = MONEY_TARGET[task.id];
    if (money) setPendingMoneyTarget(money);
    const index = exampleIndexOf(task.exampleKey);
    if (index !== null) setPendingExample(task.module, index);
    openModule(getModule(task.module));
  };
  const pickTab = (next: HomeTab) => {
    if (isSpaceTab(next)) { set({ space: next }); setView(null); } else setView(next);
    setShowAll(false);
  };

  const proTag = (m: ModuleDef) => (m.pro && !isPro ? t('home.proTag') : null);

  /** A module, as a row. Study rows also carry the symbols the course is about. */
  const moduleRow = (m: ModuleDef, i: number, withStrip = false) => (
    <Enter key={m.id} index={i}>
      <ToolRow id={m.id} title={t(m.titleKey)} sub={t(m.blurbKey)} fill={toolFillOf(m.id, fill)} strip={withStrip ? m.strip : undefined} tag={proTag(m)} label={`${t(m.titleKey)}, ${t(m.blurbKey)}`} onPress={() => openModule(m)} />
    </Enter>
  );

  /** A task in plain words, with the tool it opens underneath, on that tool's tile. */
  const taskRow = (key: string, m: ModuleDef, title: string, sub: string, onPress: () => void, big: boolean, locked = false) => (
    <ToolRow key={key} id={m.id} title={title} sub={sub} fill={toolFillOf(m.id, fill)} big={big} tag={locked ? t('home.proTag') : null} label={locked ? `${title}, ${sub}, ${t('home.proTag')}` : `${title}, ${sub}`} onPress={onPress} />
  );

  const allTools = availableByGroup().map((g) => (
    <View key={g.group} style={{ marginBottom: 8 }}>
      {/* the row keeps the heading at the start edge even when its text falls back to English in a right-to-left page */}
      <View style={{ flexDirection: 'row', marginBottom: 6 }}>
        <Text variant="small" tone="soft" accessibilityRole="header">{t(g.titleKey)}</Text>
      </View>
      {g.modules.map((m, i) => moduleRow(m, i, g.group === 'study'))}
    </View>
  ));

  const available = availableModules().map((m) => m.id);
  const searching = !!query.trim();
  let main: React.ReactNode;
  let shown = 0;
  if (searching) {
    main = hits.length ? (
      hits.map((h) => (h.kind === 'task'
        ? (() => {
            const locked = !canOpenTask(h.task, isPro);
            return taskRow(`t-${h.task.id}`, h.module, h.title, t(h.module.titleKey), () => (locked ? openLocked(h.module) : openTask(h.task)), false, locked);
          })()
        : (() => {
            const locked = !!h.module.pro && !isPro;
            return taskRow(`m-${h.module.id}`, h.module, h.title, t(h.module.blurbKey), () => (locked ? openLocked(h.module) : openModule(h.module)), false, locked);
          })()))
    ) : (
      <Text variant="body" tone="soft" style={{ marginVertical: 12 }}>{t('home.noMatch')}</Text>
    );
  } else if (showAll) {
    main = allTools;
  } else if (assist) {
    // calm view: a layer over whichever tab is chosen. Four plain-words rows, nothing else,
    // and only rows that work for this person: the calm view never leads to a locked screen.
    const byId = new Map(openTasks(isPro).map((x) => [x.id, x] as const));
    let ids = calmTasks(profile, [...byId.keys()], space);
    if (!isSpaceTab(tab)) {
      const mine = new Set(tabTools(tab, [], available));
      const inView = [...byId.values()].filter((x) => mine.has(x.module)).map((x) => x.id);
      if (inView.length) ids = inView;
    }
    shown = ids.length;
    main = ids.map((id) => {
      const task = byId.get(id)!;
      return taskRow(id, getModule(task.module), t(task.titleKey), t(getModule(task.module).titleKey), () => openTask(task), true);
    });
  } else {
    const tools = tabTools(tab, homeTools(space, profile, available), available).map(getModule);
    shown = tools.length;
    main = tools.map((m, i) => moduleRow(m, i, tab === 'study'));
  }

  const label = searching ? null : showAll ? t('home.about.all') : assist ? t('home.about.calm') : t('home.yourTools');
  const count = searching || showAll ? null : toolCount(shown, available.length);
  const ctaLabel = trial.eligible ? t('home.plusCtaTrial') : t('home.plusCta');
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScreenBackground />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          {/* the wordmark takes the room the chip leaves; a long word wraps, and shrinks only if two lines are not enough */}
          <View style={{ flex: 1, flexShrink: 1, minWidth: 0, marginEnd: 12 }}>
            <Text variant="h1" accessibilityRole="header" accessibilityLabel={t('home.wordmark')} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
              <Text variant="h1" style={{ color: palette.brandRose }}>{t('home.wordmark').slice(0, 1)}</Text>
              {t('home.wordmark').slice(1)}
            </Text>
          </View>
          <GlassChip accessibilityLabel={t('home.settings')} onPress={() => router.push('/settings')} style={{ flexShrink: 0 }}>
            <Text variant="bodyBold" numberOfLines={1}>{t('home.settings')}</Text>
          </GlassChip>
        </View>

        {/* which space (and the two views), and separately whether the calm view is laid over it */}
        <View style={{ marginTop: 10, marginBottom: 8 }}>
          <SpaceTabs tab={tab} onPick={pickTab} />
        </View>
        <CalmSwitch variant="card" on={assist} onChange={(v) => { set({ assist: v }); setShowAll(false); }} style={{ marginBottom: 6 }} />

        {/* same box as a Card; the input sits inside a View so the hard shadow stays behind it on web too */}
        <Card style={{ marginBottom: 8 }}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('home.search')}
            placeholderTextColor={th.inkSoft}
            accessibilityLabel={t('home.search')}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            style={{ minHeight: assist ? 52 : 46, color: th.ink, paddingHorizontal: 12, paddingVertical: 8, fontFamily: 'CourierPrime_400Regular', fontSize: assist ? 18 : 16 }}
          />
        </Card>

        {label ? (
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text variant="script" tone="accent" style={{ flexShrink: 1 }}>{label}</Text>
            {count ? <Text variant="micro" tone="soft" style={{ marginStart: 12 }}>{t('home.count', count)}</Text> : null}
          </View>
        ) : null}
        {main}
        {/* a generated print-style picture of the tools; decoration, so only where the screen is otherwise empty */}
        {!searching && !showAll && !assist && tab === 'everyday' ? (
          <Enter index={5}>
            <Card style={{ marginBottom: 8, marginTop: 4 }}>
              <Image source={DESK} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" resizeMode="cover" style={{ width: '100%', height: Math.round((Math.min(width, 520) - 48) * 9 / 16) }} />
            </Card>
          </Enter>
        ) : null}
        {!searching ? (
          <Press kind="select" accessibilityRole="button" accessibilityState={{ expanded: showAll }} onPress={() => setShowAll(!showAll)} style={{ minHeight: geometry.hit, justifyContent: 'center', alignItems: 'center', borderWidth: geometry.border, borderStyle: 'dashed', borderColor: th.border, marginTop: 4, marginBottom: 12 }}>
            <Text variant="bodyBold">{t(showAll ? 'home.fewerTools' : 'home.allTools')}</Text>
          </Press>
        ) : null}
        {/* The calm view never sells, on purpose: no Plus card there, and no task that leads to a locked screen. Not a bug.
            The paywall stays reachable from Settings, which the calm view keeps. */}
        {!isPro && !assist ? (
          <Card fill={fill} gradient={tileGradient(fill)} style={{ marginTop: 8, padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Text variant="h2" style={{ flexShrink: 1 }}>{t('home.plus')}</Text>
              {/* the store's own words ("7 days free"), or a plain "free trial" when it gave none; nothing when not eligible or not loaded */}
              {trial.eligible ? <Text variant="script" tone="accent" style={{ marginStart: 12 }}>{trial.description ?? t('home.plusTrialGeneric')}</Text> : null}
            </View>
            <Text variant="small" tone="soft" style={{ marginTop: 4 }}>{t('home.proBlurb')}</Text>
            <Press kind="open" accessibilityRole="button" accessibilityLabel={`${t('home.plus')}, ${ctaLabel}`} onPress={() => router.push('/paywall')} style={{ marginTop: 12, alignSelf: 'flex-start', minHeight: geometry.hit, justifyContent: 'center' }}>
              <View style={{ marginEnd: SH, marginBottom: SH }}>
                <View pointerEvents="none" style={{ position: 'absolute', start: SH, top: SH, end: -SH, bottom: -SH, borderRadius: geometry.radius.pill, backgroundColor: th.shadow }} />
                <View style={{ minHeight: 38, paddingHorizontal: 20, justifyContent: 'center', borderRadius: geometry.radius.pill, borderWidth: geometry.border, borderColor: th.border, backgroundColor: th.surface }}>
                  <Text variant="bodyBold">{ctaLabel}</Text>
                </View>
              </View>
            </Press>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
