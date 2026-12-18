import React, { useEffect, useMemo, useState } from 'react';
import { I18nManager, Image, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../src/state/settings';
import { usePro } from '../src/state/pro';
import { geometry, motion, palette } from '../src/design/tokens';
import { availableByGroup, availableModules, getModule, type ModuleDef } from '../src/modules/registry';
import { canOpenTask, openTasks, search, type TaskDef } from '../src/modules/tasks';
import { exampleIndexOf, setPendingExample } from '../src/modules/pending';
import { calmTasks, homeTools, spaceOf, SPACES, type Space } from '../src/features/profile';
import { shotStr } from '../src/shot/params';
import { Art, ArtChip, Card, Enter, OnFill, Press, Text, Wobble, toolFillOf, useMotionMode, useTheme } from '../src/ui';
import { CalmSwitch } from '../src/ui/CalmSwitch';
import { TouchGlass } from '../src/ui/Glass';
import { slideX, tabGeometry } from '../src/ui/glassPlan';
import { ScreenBackground } from '../src/ui/Gradient';
import { tile as tileGradient } from '../src/ui/gradientPlan';

/** The drawing and the colour that stand for each space on the switch. */
const SPACE_LOOK: Record<Space, { art: string; fill: string }> = {
  everyday: { art: 'everyday', fill: palette.cream },
  study: { art: 'homework', fill: palette.blueFill },
};
const MONO = { fontFamily: 'CourierPrime_700Bold' } as const;
/** Course symbols (∧ → ∫ ...) need the one face that has them all. */
const SYMBOLS = { fontFamily: 'JetBrainsMono_700Bold' } as const;

const DESK = require('../assets/art/desk.jpg');

/** One space tab. It owns its touched state so a touch re-renders the tab, not the whole Home screen. */
function SpaceTab({ s, on, narrow, tiny, onPick }: { s: Space; on: boolean; narrow: boolean; tiny: boolean; onPick: () => void }) {
  const { t } = useTranslation();
  const [touched, setTouched] = useState(false);
  const look = SPACE_LOOK[s];
  return (
    <Press
      kind="select"
      onPress={onPick}
      onPressIn={() => setTouched(true)}
      onPressOut={() => setTouched(false)}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={t(`home.space.${s}`)}
      accessibilityHint={t(`home.spaceHint.${s}`)}
      style={{ flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: narrow ? 4 : 8 }}
    >
      <TouchGlass touched={touched} />
      <OnFill.Provider value={on}>
        {tiny ? null : <View style={{ opacity: on ? 1 : 0.45 }}><Art kind={look.art} size={narrow ? 22 : 30} /></View>}
        {/* one line, and it shrinks before it clips: small phones and longer words in other languages */}
        <Text variant="h3" tone={on ? 'ink' : 'soft'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[{ marginStart: tiny ? 0 : narrow ? 4 : 6, flexShrink: 1 }, narrow ? { fontSize: 16 } : null]}>{t(`home.space.${s}`)}</Text>
      </OnFill.Provider>
    </Press>
  );
}

/**
 * The two spaces, side by side. The chosen one is a coloured block with a thick underline that slides to the new tab
 * with one settle spring (tier 2); with Reduce Motion, calm mode or a screenshot build it jumps. The block and the
 * underline are one layer under the tabs, so the tabs themselves never move.
 */
function SpaceTabs({ space, narrow, tiny, onPick }: { space: Space; narrow: boolean; tiny: boolean; onPick: (s: Space) => void }) {
  const { t: th } = useTheme();
  const mode = useMotionMode();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, SPACES.indexOf(space));
  const pos = useSharedValue(index);
  useEffect(() => {
    pos.set(mode === 'full' ? withSpring(index, { mass: motion.settle.mass, stiffness: motion.settle.stiffness, damping: motion.settle.damping }) : index);
  }, [index, mode, pos]);
  const geo = tabGeometry(Math.max(0, width - 2 * geometry.border), SPACES.length, geometry.border);
  const step = geo.tabWidth + geometry.border;
  const rtl = I18nManager.isRTL;
  const fills = SPACES.map((s) => SPACE_LOOK[s].fill);
  const stops = SPACES.map((_, i) => i);
  const slider = useAnimatedStyle(() => ({
    transform: [{ translateX: slideX(pos.get(), step, rtl) }],
    backgroundColor: interpolateColor(pos.get(), stops, fills),
  }));
  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flex: 1, flexDirection: 'row', borderWidth: geometry.border, borderColor: th.border, backgroundColor: th.surface }}
    >
      {width > 0 ? (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, start: 0, width: geo.tabWidth }, slider]}>
          <View style={{ position: 'absolute', start: 0, end: 0, bottom: 0, height: 5, backgroundColor: th.border }} />
        </Animated.View>
      ) : null}
      {SPACES.map((s, i) => (
        <React.Fragment key={s}>
          {i ? <View style={{ width: geometry.border, backgroundColor: th.border }} /> : null}
          {/* before the first layout the chosen tab paints its own fill, so there is no blank frame */}
          <View style={{ flex: 1, backgroundColor: width === 0 && s === space ? SPACE_LOOK[s].fill : 'transparent' }}>
            <SpaceTab s={s} on={s === space} narrow={narrow} tiny={tiny} onPick={() => onPick(s)} />
          </View>
        </React.Fragment>
      ))}
    </View>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const narrow = width < 400;
  const tiny = width < 350; // a zoomed small phone: the word matters more than the drawing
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
  const profile = useMemo(() => ({ who, level, purposes }), [who, level, purposes]);
  const hits = useMemo(() => (query.trim() ? search(query, t) : []), [query, t]);
  if (!onboarded) return <Redirect href="/onboarding" />;

  const set = useSettings.getState().set;
  const space = spaceOf(profile, chosenSpace);

  const openModule = (m: ModuleDef) => router.push(m.route as never);
  /** A locked tool: say which one on the paywall (it reads `module` and `name`), instead of opening a bare locked screen. */
  const openLocked = (m: ModuleDef) => router.push({ pathname: '/paywall', params: { module: m.id, name: t(m.titleKey) } } as never);
  const openTask = (task: TaskDef) => {
    const index = exampleIndexOf(task.exampleKey);
    if (index !== null) setPendingExample(task.module, index);
    openModule(getModule(task.module));
  };

  const proTag = (m: ModuleDef) => (m.pro && !isPro ? <Text variant="micro" tone="soft">{t('home.proTag')}</Text> : null);

  /** Everyday: a big colourful tile per tool. */
  const tile = (m: ModuleDef, i: number) => (
    <Enter key={m.id} index={i} style={{ width: '50%', padding: 6 }}>
    <Press sink accessibilityRole="button" accessibilityLabel={`${t(m.titleKey)}, ${t(m.blurbKey)}`} onPress={() => openModule(m)}>
      <Card fill={toolFillOf(m.id, fill)} gradient={tileGradient(toolFillOf(m.id, fill))} style={{ padding: 14, minHeight: 172, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <Wobble index={i}><Art kind={m.id} size={76} /></Wobble>
          {proTag(m)}
        </View>
        <View>
          <Text variant="h3">{t(m.titleKey)}</Text>
          <Text variant="small" tone="soft">{t(m.blurbKey)}</Text>
        </View>
      </Card>
    </Press>
    </Enter>
  );

  /** Study: a numbered course line, with the symbols the course is about. Denser than a tile on purpose. */
  const course = (m: ModuleDef, i: number) => (
    <Enter key={m.id} index={i} style={{ marginBottom: 10 }}>
    <Press sink accessibilityRole="button" accessibilityLabel={`${t(m.titleKey)}, ${t(m.blurbKey)}`} onPress={() => openModule(m)}>
      <Card style={{ flexDirection: 'row', minHeight: 84 }}>
        <View style={{ width: 62, backgroundColor: toolFillOf(m.id, fill), borderEndWidth: geometry.border, borderColor: th.border, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 }}>
          <OnFill.Provider value>
            <Text variant="micro" style={MONO}>{String(i + 1).padStart(2, '0')}</Text>
          </OnFill.Provider>
          <Art kind={m.id} size={38} />
        </View>
        <View style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <Text variant="h3" style={{ flexShrink: 1 }}>{t(m.titleKey)}</Text>
            {proTag(m)}
          </View>
          <Text variant="small" tone="soft">{t(m.blurbKey)}</Text>
          {m.strip?.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {m.strip.map((s) => (
                <View key={s} style={{ borderWidth: geometry.borderThin, borderColor: th.border, paddingHorizontal: 6, paddingVertical: 1, marginEnd: 6, marginBottom: 2 }}>
                  <Text variant="micro" style={SYMBOLS}>{s}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </Card>
    </Press>
    </Enter>
  );

  /** A wide row: a task in plain words, with the tool it opens underneath, on that tool's colour. */
  const row = (key: string, kind: string, title: string, sub: string, onPress: () => void, big: boolean, locked = false) => (
    <Press sink key={key} accessibilityRole="button" accessibilityLabel={locked ? `${title}, ${sub}, ${t('home.proTag')}` : `${title}, ${sub}`} onPress={onPress} style={{ marginBottom: 10 }}>
      <Card style={{ paddingHorizontal: 12, paddingVertical: big ? 12 : 8, minHeight: big ? 76 : 56, flexDirection: 'row', alignItems: 'center' }}>
        <ArtChip kind={kind} fill={toolFillOf(kind, fill)} size={big ? 56 : 44} />
        <View style={{ flex: 1, marginStart: 12 }}>
          <Text variant="bodyBold" style={big ? { fontSize: 18, lineHeight: 24 } : undefined}>{title}</Text>
          <Text variant="small" tone="soft">{sub}</Text>
        </View>
        {locked ? <Text variant="micro" tone="soft" style={{ marginStart: 8 }}>{t('home.proTag')}</Text> : null}
      </Card>
    </Press>
  );

  const allTools = availableByGroup().map((g) => (
    <View key={g.group} style={{ marginBottom: 8 }}>
      {/* the row keeps the heading at the start edge even when its text falls back to English in a right-to-left page */}
      <View style={{ flexDirection: 'row', marginBottom: 2 }}>
        <Text variant="small" tone="soft" accessibilityRole="header">{t(g.titleKey)}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
        {g.modules.map(tile)}
      </View>
    </View>
  ));

  const searching = !!query.trim();
  let main: React.ReactNode;
  if (searching) {
    main = hits.length ? (
      hits.map((h) => (h.kind === 'task'
        ? (() => {
            const locked = !canOpenTask(h.task, isPro);
            return row(`t-${h.task.id}`, h.module.id, h.title, t(h.module.titleKey), () => (locked ? openLocked(h.module) : openTask(h.task)), false, locked);
          })()
        : (() => {
            const locked = !!h.module.pro && !isPro;
            return row(`m-${h.module.id}`, h.module.id, h.title, t(h.module.blurbKey), () => (locked ? openLocked(h.module) : openModule(h.module)), false, locked);
          })()))
    ) : (
      <Text variant="body" tone="soft" style={{ marginVertical: 12 }}>{t('home.noMatch')}</Text>
    );
  } else if (showAll) {
    main = allTools;
  } else if (assist) {
    // calm view: a layer over whichever space is chosen. Four plain-words rows, nothing else,
    // and only rows that work for this person: the calm view never leads to a locked screen.
    const byId = new Map(openTasks(isPro).map((x) => [x.id, x] as const));
    main = calmTasks(profile, [...byId.keys()], space).map((id) => {
      const task = byId.get(id)!;
      return row(id, task.module, t(task.titleKey), t(getModule(task.module).titleKey), () => openTask(task), true);
    });
  } else {
    const tools = homeTools(space, profile, availableModules().map((m) => m.id)).map(getModule);
    main = space === 'study'
      ? tools.map(course)
      : <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, marginBottom: 8 }}>{tools.map(tile)}</View>;
  }

  const about = searching ? null : showAll ? t('home.about.all') : assist ? t('home.about.calm') : t(`home.about.${space}`);
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScreenBackground />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          {/* the title takes the room the settings link leaves; a long title wraps to a second line, and shrinks only if two lines are not enough */}
          <View style={{ flex: 1, flexShrink: 1, minWidth: 0, marginEnd: 12 }}>
            <Text variant="h1" accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{t('home.title')}</Text>
          </View>
          <Press accessibilityRole="button" accessibilityLabel={t('home.settings')} onPress={() => router.push('/settings')} style={{ minHeight: geometry.hit, minWidth: geometry.hit, flexShrink: 0, justifyContent: 'center', alignItems: 'flex-end' }}>
            <Text variant="small" tone="accent">{t('home.settings')}</Text>
          </Press>
        </View>

        {/* which space, and (separately) whether the calm view is laid over it */}
        <View style={{ flexDirection: 'row', alignItems: 'stretch', marginTop: 4, marginBottom: 6 }}>
          <SpaceTabs space={space} narrow={narrow} tiny={tiny} onPick={(s) => { set({ space: s }); setShowAll(false); }} />
          <CalmSwitch on={assist} onChange={(v) => { set({ assist: v }); setShowAll(false); }} style={{ marginStart: 10 }} />
        </View>
        {about ? <Text variant="script" tone="accent" style={{ marginBottom: 10 }}>{about}</Text> : <View style={{ height: 10 }} />}

        {/* same box as a Card; the input sits inside a View so the hard shadow stays behind it on web too */}
        <Card style={{ marginBottom: 12 }}>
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
        {main}
        {/* a generated print-style picture of the tools; decoration, so only where the screen is otherwise empty */}
        {!searching && !showAll && !assist && space === 'everyday' ? (
          <Enter index={5}>
            <Card style={{ marginBottom: 12 }}>
              <Image source={DESK} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" resizeMode="cover" style={{ width: '100%', height: Math.round((Math.min(width, 520) - 48) * 9 / 16) }} />
            </Card>
          </Enter>
        ) : null}
        {!searching ? (
          <Press kind="select" accessibilityRole="button" accessibilityState={{ expanded: showAll }} onPress={() => setShowAll(!showAll)} style={{ minHeight: geometry.hit, justifyContent: 'center', alignItems: 'center', borderWidth: geometry.border, borderStyle: 'dashed', borderColor: th.border, marginTop: 4, marginBottom: 12 }}>
            <Text variant="bodyBold">{t(showAll ? 'home.fewerTools' : 'home.allTools')}</Text>
          </Press>
        ) : null}
        {/* The calm view never sells, on purpose: no Pro card there, and no task that leads to a locked screen. Not a bug.
            The paywall stays reachable from Settings, which the calm view keeps. */}
        {!isPro && !assist ? (
          <Press sink accessibilityRole="button" accessibilityLabel={t('home.pro')} onPress={() => router.push('/paywall')} style={{ marginTop: 8, minHeight: geometry.hit }}>
            <Card fill={fill} gradient={tileGradient(fill)} style={{ padding: 14 }}>
              <Text variant="h3">{t('home.pro')}</Text>
              <Text variant="small" tone="soft">{t('home.proBlurb')}</Text>
            </Card>
          </Press>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
