import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../src/state/settings';
import { usePro } from '../src/state/pro';
import { geometry } from '../src/design/tokens';
import { availableByGroup, availableModules, getModule, type ModuleDef } from '../src/modules/registry';
import { availableTasks, search, type TaskDef } from '../src/modules/tasks';
import { exampleIndexOf, setPendingExample } from '../src/modules/pending';
import { calmTasks, featured, isAnswered, trackOf } from '../src/features/profile';
import { shotStr } from '../src/shot/params';
import { Art, ArtChip, Card, Text, useTheme } from '../src/ui';

const FILLS = ['rose', 'cream', 'mint'] as const;

export default function Home() {
  const { t } = useTranslation();
  const { t: th, fill } = useTheme();
  const onboarded = useSettings((s) => s.onboarded);
  const who = useSettings((s) => s.who);
  const level = useSettings((s) => s.level);
  const purposes = useSettings((s) => s.purposes);
  const assist = useSettings((s) => s.assist);
  const isPro = usePro((s) => s.isPro);
  const [query, setQuery] = useState(() => shotStr('q', ''));
  const [showAll, setShowAll] = useState(false);
  const profile = useMemo(() => ({ who, level, purposes }), [who, level, purposes]);
  const hits = useMemo(() => (query.trim() ? search(query, t) : []), [query, t]);
  if (!onboarded) return <Redirect href="/onboarding" />;

  const fills = { rose: fill, cream: '#F9F2D3', mint: '#D4E7D9' };
  const answered = isAnswered(profile);
  // nothing answered and no calm view: the full toolbox, exactly as before
  const everything = showAll || (!answered && !assist);

  const openModule = (m: ModuleDef) => router.push(m.route as never);
  const openTask = (task: TaskDef) => {
    const index = exampleIndexOf(task.exampleKey);
    if (index !== null) setPendingExample(task.module, index);
    openModule(getModule(task.module));
  };

  const tile = (m: ModuleDef, i: number) => (
    <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`${t(m.titleKey)}, ${t(m.blurbKey)}`} onPress={() => openModule(m)} style={{ width: '50%', padding: 6 }}>
      <Card fill={fills[FILLS[i % 3]]} style={{ padding: 14, minHeight: 156, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <Art kind={m.id} size={58} />
          {m.pro && !isPro ? <Text variant="micro" tone="soft">{t('home.proTag')}</Text> : null}
        </View>
        <View>
          <Text variant="h3">{t(m.titleKey)}</Text>
          <Text variant="small" tone="soft">{t(m.blurbKey)}</Text>
        </View>
      </Card>
    </Pressable>
  );

  /** A wide row: a task in plain words, with the tool it opens underneath. */
  const CHIP = ['#ECC7D1', '#F9F2D3', '#D4E7D9'];
  const row = (key: string, kind: string, title: string, sub: string, onPress: () => void, big: boolean, i: number) => (
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${title}, ${sub}`} onPress={onPress} style={{ marginBottom: 10 }}>
      <Card style={{ paddingHorizontal: 12, paddingVertical: big ? 12 : 8, minHeight: big ? 76 : 56, flexDirection: 'row', alignItems: 'center' }}>
        <ArtChip kind={kind} fill={CHIP[i % 3]} size={big ? 52 : 40} />
        <View style={{ flex: 1, marginStart: 12 }}>
          <Text variant="bodyBold" style={big ? { fontSize: 18, lineHeight: 24 } : undefined}>{title}</Text>
          <Text variant="small" tone="soft">{sub}</Text>
        </View>
      </Card>
    </Pressable>
  );

  let n = 0;
  const groups = availableByGroup().map((g) => ({ ...g, modules: g.modules.map((m) => ({ m, i: n++ })) }));
  const allTools = groups.map((g) => (
    <View key={g.group} style={{ marginBottom: 8 }}>
      {/* the row keeps the heading at the start edge even when its text falls back to English in a right-to-left page */}
      <View style={{ flexDirection: 'row', marginBottom: 2 }}>
        <Text variant="small" tone="soft" accessibilityRole="header">{t(g.titleKey)}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
        {g.modules.map(({ m, i }) => tile(m, i))}
      </View>
    </View>
  ));

  let main: React.ReactNode;
  if (query.trim()) {
    main = hits.length ? (
      hits.map((h, i) => (h.kind === 'task'
        ? row(`t-${h.task.id}`, h.module.id, h.title, t(h.module.titleKey), () => openTask(h.task), false, i)
        : row(`m-${h.module.id}`, h.module.id, h.title, t(h.module.blurbKey), () => openModule(h.module), false, i)))
    ) : (
      <Text variant="body" tone="soft" style={{ marginVertical: 12 }}>{t('home.noMatch')}</Text>
    );
  } else if (everything) {
    main = allTools;
  } else if (assist) {
    const byId = new Map(availableTasks().map((x) => [x.id, x] as const));
    main = (
      <>
        {calmTasks(profile, [...byId.keys()]).map((id, i) => {
          const task = byId.get(id)!;
          return row(id, task.module, t(task.titleKey), t(getModule(task.module).titleKey), () => openTask(task), true, i);
        })}
        <Text variant="script" tone="accent" style={{ textAlign: 'center', marginBottom: 8 }}>{t('home.calmHint')}</Text>
      </>
    );
  } else {
    const ids = featured(profile, availableModules().map((m) => m.id));
    main = <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, marginBottom: 8 }}>{ids.map((id, i) => tile(getModule(id), i))}</View>;
  }

  const chip = assist ? t('home.calmOn') : answered ? t(`home.track.${trackOf(profile)}`) : null;
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text variant="h1">{t('home.title')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('home.settings')} onPress={() => router.push('/settings')} style={{ minHeight: geometry.hit, minWidth: geometry.hit, justifyContent: 'center', alignItems: 'flex-end' }}>
            <Text variant="small" tone="accent">{t('home.settings')}</Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <Text variant="script" tone="accent">{t('home.hint')} →</Text>
          {chip ? (
            <View style={{ borderWidth: geometry.borderThin, borderColor: th.border, borderRadius: geometry.radius.pill, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: assist ? '#D4E7D9' : th.surface }}>
              <Text variant="micro" style={assist ? { color: '#1C1B1A' } : undefined}>{chip}</Text>
            </View>
          ) : null}
        </View>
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
            style={{ minHeight: 46, color: th.ink, paddingHorizontal: 12, paddingVertical: 8, fontFamily: 'CourierPrime_400Regular', fontSize: 16 }}
          />
        </Card>
        {main}
        {!query.trim() && (answered || assist) ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showAll }} onPress={() => setShowAll(!showAll)} style={{ minHeight: geometry.hit, justifyContent: 'center', alignItems: 'center', borderWidth: geometry.border, borderStyle: 'dashed', borderColor: th.border, marginTop: 4, marginBottom: 12 }}>
            <Text variant="bodyBold">{t(showAll ? 'home.fewerTools' : 'home.allTools')}</Text>
          </Pressable>
        ) : null}
        {!isPro && !assist ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('home.pro')} onPress={() => router.push('/paywall')} style={{ marginTop: 8, minHeight: geometry.hit }}>
            <Card fill={fill} style={{ padding: 14 }}>
              <Text variant="h3">{t('home.pro')}</Text>
              <Text variant="small" tone="soft">{t('home.proBlurb')}</Text>
            </Card>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
