import React, { useMemo, useState } from 'react';
import { Keyboard, Platform, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { geometry, palette } from '../src/design/tokens';
import { isRtl } from '../src/i18n/fontPolicy';
import { availableModules, getModule, type ModuleDef } from '../src/modules/registry';
import { canOpenTask, findTask, numberHelpScore, search, tryChips, type TaskDef } from '../src/modules/tasks';
import { useCalcHistory } from '../src/modules/calculator/historyStore';
import { useHomePrefs } from '../src/modules/home/prefs';
import { openLocked, openModule, openNumberHelp, openTask } from '../src/modules/home/open';
import { GroupLabel, HardBox, ResultRow } from '../src/modules/home/parts';
import { useSettings } from '../src/state/settings';
import { usePro } from '../src/state/pro';
import { Press, Text, toolFillOf, useTheme } from '../src/ui';
import { Icon, IconButton } from '../src/ui/Icon';
import { ScreenBackground } from '../src/ui/Gradient';

/** Tasks shown before the list says "there are more, keep typing". */
const TASK_MAX = 12;

export default function Search() {
  const { t, i18n } = useTranslation();
  const { t: th, fill, accent } = useTheme();
  const params = useLocalSearchParams<{ q?: string }>();
  const linked = typeof params.q === 'string' ? params.q : '';
  const [query, setQuery] = useState(linked);
  // a link may arrive while the screen is already open
  const [seen, setSeen] = useState(linked);
  if (linked !== seen) {
    setSeen(linked);
    setQuery(linked);
  }
  const isPro = usePro((s) => s.isPro);
  const calm = useSettings((s) => s.assist);
  const recent = useHomePrefs((s) => s.recent);
  const remember = useHomePrefs((s) => s.remember);
  const lastSum = useCalcHistory((s) => s.entries[0]);

  const typed = query.trim();
  const hits = useMemo(() => (typed ? search(typed, t) : []), [typed, t]);
  const tasks = hits.flatMap((h) => (h.kind === 'task' ? [h] : []));
  // a language without its own chip words shows the tasks' own titles instead of English ones
  const lang = i18n.language;
  const chips = useMemo(() => tryChips(t, (key) => i18n.getResource(lang, 'translation', key) !== undefined || (lang.startsWith('en') && i18n.exists(key))), [t, i18n, lang]);
  const tools = hits.flatMap((h) => (h.kind === 'module' ? [h.module] : []));
  const helpScore = numberHelpScore(typed, t);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const go = (id: string, open: () => void) => {
    Keyboard.dismiss();
    remember(id);
    open();
  };

  const taskRow = (task: TaskDef, title: string, q?: string) => {
    const m = getModule(task.module);
    const locked = !canOpenTask(task, isPro);
    return (
      <ResultRow
        key={`t:${task.id}`}
        art={task.art ?? m.id}
        fill={toolFillOf(m.id, fill)}
        title={title}
        query={q}
        crumb={[t(m.titleKey), ...(task.path ?? []).map((k) => t(k))].join(' › ')}
        pro={locked}
        onPress={() => go(`t:${task.id}`, () => (locked ? openLocked(m, t(m.titleKey)) : openTask(task)))}
      />
    );
  };

  const toolRow = (m: ModuleDef, q?: string) => {
    const locked = !!m.pro && !isPro;
    return (
      <ResultRow
        key={`m:${m.id}`}
        art={m.id}
        fill={toolFillOf(m.id, fill)}
        title={t(m.titleKey)}
        query={q}
        crumb={t(m.blurbKey)}
        pro={locked}
        onPress={() => go(`m:${m.id}`, () => (locked ? openLocked(m, t(m.titleKey)) : openModule(m)))}
      />
    );
  };

  const helpRow = (q?: string) => (
    <ResultRow key="help" icon="numberline" fill={palette.butter} title={t('search.numberHelp.title')} query={q} crumb={t('search.numberHelp.crumb')} onPress={() => go('help', openNumberHelp)} />
  );

  const recentRows = recent.map((id) => {
    if (id === 'help') return helpRow();
    const name = id.slice(2);
    if (id.startsWith('t:')) {
      const task = findTask(name);
      return task ? taskRow(task, t(task.titleKey)) : null;
    }
    const m = availableModules().find((x) => x.id === name);
    return m ? toolRow(m) : null;
  }).filter(Boolean);

  const idle = (
    <>
      <View style={{ gap: 8 }}>
        <GroupLabel>{t('search.try')}</GroupLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {chips.map(({ id, word }) => {
            return (
              <Press key={id} kind="select" accessibilityRole="button" accessibilityLabel={word} onPress={() => setQuery(word)} style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
                <View style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderWidth: geometry.border, borderColor: th.border, borderRadius: geometry.radius.pill, backgroundColor: th.surface }}>
                  <Text variant="bodyBold" style={{ fontSize: 13, lineHeight: 18 }}>{word}</Text>
                </View>
              </Press>
            );
          })}
        </View>
      </View>
      {lastSum || recentRows.length ? (
        <View style={{ gap: 2 }}>
          <GroupLabel>{t('search.recent')}</GroupLabel>
          {lastSum ? (
            <ResultRow
              art="calculator"
              fill={toolFillOf('calculator', fill)}
              title={lastSum.expr}
              crumb={t('search.sumCrumb', { tool: t('tools.calculator.name'), answer: lastSum.answer })}
              onPress={() => { Keyboard.dismiss(); router.push({ pathname: '/calculator', params: { expr: lastSum.expr } } as never); }}
            />
          ) : null}
          {recentRows}
        </View>
      ) : null}
      {/* the calm Home shows four things, so the whole list lives here */}
      {calm ? (
        <View style={{ gap: 2 }}>
          <GroupLabel>{t('search.tools')}</GroupLabel>
          {availableModules().map((m) => toolRow(m))}
        </View>
      ) : null}
    </>
  );

  const toolRows = tools.map((m) => toolRow(m, typed));
  if (helpScore > 0) toolRows.unshift(helpRow(typed));
  const results = tasks.length || toolRows.length ? (
    <>
      {tasks.length ? (
        <View style={{ gap: 2 }}>
          <GroupLabel>{t('search.tasks')}</GroupLabel>
          {tasks.slice(0, TASK_MAX).map((h) => taskRow(h.task, h.title, typed))}
        </View>
      ) : null}
      {toolRows.length ? (
        <View style={{ gap: 2 }}>
          <GroupLabel>{t('search.tools')}</GroupLabel>
          {toolRows}
        </View>
      ) : null}
    </>
  ) : (
    <Text variant="body" tone="soft" accessibilityLiveRegion="polite">{t('search.noMatch')}</Text>
  );

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScreenBackground />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 4, minHeight: 56 }}>
        <IconButton icon="back" label={t('header.back')} onPress={back} testID="header-back" />
        <View style={{ flex: 1 }}>
          <HardBox shadow={0} style={{ minHeight: geometry.hit, flexDirection: 'row', alignItems: 'center', gap: 8, paddingStart: 12 }}>
            <Icon name="search" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              autoFocus
              placeholder={t('search.placeholder')}
              placeholderTextColor={th.inkSoft}
              accessibilityLabel={t('search.placeholder')}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              selectionColor={accent}
              maxFontSizeMultiplier={1.4}
              style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', color: th.ink, paddingVertical: 6, paddingEnd: 8, fontFamily: typed ? 'CourierPrime_700Bold' : 'CourierPrime_400Regular', fontSize: 15, textAlign: isRtl(i18n.language) ? 'right' : 'left', ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) }}
            />
            {query ? (
              <Press kind="select" accessibilityRole="button" accessibilityLabel={t('search.clear')} onPress={() => setQuery('')} style={{ width: geometry.hit, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', opacity: 0.6 }}>
                <Icon name="close" size={20} />
              </Press>
            ) : null}
          </HardBox>
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 40, gap: typed ? 12 : 18 }}>
        {typed ? results : idle}
      </ScrollView>
    </SafeAreaView>
  );
}
