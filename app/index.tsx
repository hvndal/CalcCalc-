import React, { useMemo, useState } from 'react';
import { Image, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../src/state/settings';
import { usePro } from '../src/state/pro';
import { geometry, palette } from '../src/design/tokens';
import { availableByGroup, availableModules, getModule, type ModuleDef } from '../src/modules/registry';
import { canOpenTask, openTasks, search, type TaskDef } from '../src/modules/tasks';
import { exampleIndexOf, setPendingExample } from '../src/modules/pending';
import { calmTasks, homeTools, spaceOf, SPACES, type Space } from '../src/features/profile';
import { shotStr } from '../src/shot/params';
import { Art, ArtChip, Card, Enter, OnFill, Press, Text, Wobble, toolFillOf, useTheme } from '../src/ui';

/** The drawing and the colour that stand for each space on the switch. */
const SPACE_LOOK: Record<Space, { art: string; fill: string }> = {
  everyday: { art: 'everyday', fill: palette.cream },
  study: { art: 'homework', fill: palette.blueFill },
};
const MONO = { fontFamily: 'CourierPrime_700Bold' } as const;
/** Course symbols (∧ → ∫ ...) need the one face that has them all. */
const SYMBOLS = { fontFamily: 'JetBrainsMono_700Bold' } as const;

const DESK = require('../assets/art/desk.jpg');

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
      <Card fill={toolFillOf(m.id, fill)} style={{ padding: 14, minHeight: 172, justifyContent: 'space-between' }}>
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
    <Press sink key={key} accessibilityRole="button" accessibilityLabel={`${title}, ${sub}`} onPress={onPress} style={{ marginBottom: 10 }}>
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
        ? row(`t-${h.task.id}`, h.module.id, h.title, t(h.module.titleKey), () => openTask(h.task), false, !canOpenTask(h.task, isPro))
        : row(`m-${h.module.id}`, h.module.id, h.title, t(h.module.blurbKey), () => openModule(h.module), false, !!h.module.pro && !isPro)))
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

  /** The two spaces, side by side. The one in use is filled in its colour and carries a thick underline. */
  const spaceTab = (s: Space) => {
    const on = s === space;
    const look = SPACE_LOOK[s];
    return (
      <Press
        kind="select"
        key={s}
        onPress={() => { set({ space: s }); setShowAll(false); }}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={t(`home.space.${s}`)}
        accessibilityHint={t(`home.spaceHint.${s}`)}
        style={{ flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: narrow ? 4 : 8, backgroundColor: on ? look.fill : th.surface, borderBottomWidth: on ? 5 : 0, borderColor: th.border }}
      >
        <OnFill.Provider value={on}>
          {tiny ? null : <View style={{ opacity: on ? 1 : 0.45 }}><Art kind={look.art} size={narrow ? 22 : 30} /></View>}
          {/* one line, and it shrinks before it clips: small phones and longer words in other languages */}
          <Text variant="h3" tone={on ? 'ink' : 'soft'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[{ marginStart: tiny ? 0 : narrow ? 4 : 6, flexShrink: 1 }, narrow ? { fontSize: 16 } : null]}>{t(`home.space.${s}`)}</Text>
        </OnFill.Provider>
      </Press>
    );
  };

  const about = searching ? null : showAll ? t('home.about.all') : assist ? t('home.about.calm') : t(`home.about.${space}`);
  return (
    <SafeAreaView style={{ flex: 1 }}>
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
          <View accessibilityRole="tablist" style={{ flex: 1, flexDirection: 'row', borderWidth: geometry.border, borderColor: th.border }}>
            {SPACES.map((s, i) => (
              <React.Fragment key={s}>
                {i ? <View style={{ width: geometry.border, backgroundColor: th.border }} /> : null}
                {spaceTab(s)}
              </React.Fragment>
            ))}
          </View>
          <Press
            kind="select"
            onPress={() => { set({ assist: !assist }); setShowAll(false); }}
            accessibilityRole="switch"
            accessibilityState={{ checked: assist }}
            accessibilityLabel={t('home.calm')}
            accessibilityHint={t('home.calmHint')}
            style={{ marginStart: 10, minWidth: 76, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderWidth: geometry.border, borderColor: th.border, borderRadius: 14, backgroundColor: assist ? palette.mint : th.surface, paddingHorizontal: 8 }}
          >
            <OnFill.Provider value={assist}>
              <Text variant="micro" tone={assist ? 'ink' : 'soft'}>{t('home.calm')}</Text>
              <View style={{ width: 40, height: 20, borderRadius: 10, borderWidth: geometry.borderThin, borderColor: assist ? palette.ink : th.border, backgroundColor: assist ? palette.ink : 'transparent', justifyContent: 'center', marginTop: 3 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, marginStart: assist ? 23 : 3, backgroundColor: assist ? palette.paper : th.ink }} />
              </View>
            </OnFill.Provider>
          </Press>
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
        {/* the calm view never sells: no Pro card there */}
        {!isPro && !assist ? (
          <Press sink accessibilityRole="button" accessibilityLabel={t('home.pro')} onPress={() => router.push('/paywall')} style={{ marginTop: 8, minHeight: geometry.hit }}>
            <Card fill={fill} style={{ padding: 14 }}>
              <Text variant="h3">{t('home.pro')}</Text>
              <Text variant="small" tone="soft">{t('home.proBlurb')}</Text>
            </Card>
          </Press>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
