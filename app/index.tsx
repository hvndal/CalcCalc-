import React, { useEffect, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Redirect, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../src/state/settings';
import { usePro } from '../src/state/pro';
import { purchases } from '../src/entitlements/purchases';
import type { PlanOffer } from '../src/entitlements/types';
import { geometry, palette } from '../src/design/tokens';
import { availableModules, getModule, type ModuleId } from '../src/modules/registry';
import { openTasks } from '../src/modules/tasks';
import { useCalcHistory } from '../src/modules/calculator/historyStore';
import { calmTasks, spaceOf } from '../src/features/profile';
import { plusTrial, tabTools } from '../src/features/homeTabs';
import { homeGroups } from '../src/modules/home/order';
import { useHomeLead } from '../src/modules/home/prefs';
import { openLocked, openModule, openNumberHelp, openTask } from '../src/modules/home/open';
import { Chevron, GroupLabel, HardBox, ToolTile } from '../src/modules/home/parts';
import { shotStr } from '../src/shot/params';
import { Enter, Press, Text, toolFillOf, useTheme } from '../src/ui';
import { Icon, IconButton } from '../src/ui/Icon';
import { ScreenBackground } from '../src/ui/Gradient';

/** A dashed box: the "pick up" strip and the Pro card are notes on the page, not tools. */
function useDashed() {
  const { t: th } = useTheme();
  return { borderWidth: geometry.border, borderStyle: 'dashed' as const, borderColor: th.border };
}

export default function Home() {
  const { t } = useTranslation();
  const { width, fontScale } = useWindowDimensions();
  const { fill } = useTheme();
  const dashed = useDashed();
  const onboarded = useSettings((s) => s.onboarded);
  const who = useSettings((s) => s.who);
  const level = useSettings((s) => s.level);
  const purposes = useSettings((s) => s.purposes);
  const chosenSpace = useSettings((s) => s.space);
  const assist = useSettings((s) => s.assist);
  const isPro = usePro((s) => s.isPro);
  const lead = useHomeLead();
  const last = useCalcHistory((s) => s.entries[0]);
  const [offers, setOffers] = useState<PlanOffer[]>([]);

  // The Pro card's trial line comes from the store's offers. Until they load (or if they never do) there is no trial text.
  useEffect(() => {
    if (isPro) return;
    let alive = true;
    purchases.getOffers().then((list) => { if (alive) setOffers(list); }).catch(() => {});
    return () => { alive = false; };
  }, [isPro]);

  if (!onboarded) return <Redirect href="/onboarding" />;
  // screenshot links written for the old Home (?q=...) now live on the search screen
  const q = shotStr('q', '');
  if (q) return <Redirect href={{ pathname: '/search', params: { q } } as never} />;

  const profile = { who, level, purposes };
  const space = spaceOf(profile, chosenSpace);
  const trial = plusTrial(offers);
  const oneColumn = fontScale > 1.3 || width < 340;
  const tight = width < 390;

  const tile = (id: ModuleId) => {
    const m = getModule(id);
    const locked = !!m.pro && !isPro;
    return (
      <ToolTile
        key={id}
        art={id}
        name={t(m.titleKey)}
        blurb={t(`home.tile.${id}`)}
        fill={toolFillOf(id, fill)}
        pro={locked}
        tight={tight}
        onPress={() => (locked ? openLocked(m, t(m.titleKey)) : openModule(m))}
      />
    );
  };

  const ctaLabel = trial.eligible ? t('home.plusCtaTrial') : t('home.plusCta');
  /** The store's own words ("7 days free"), or a plain "free trial" when it gave none; nothing when not eligible. */
  const trialLine = trial.eligible ? trial.description ?? t('home.plusTrialGeneric') : null;
  const proCard = (
    <Press key="pro" kind="open" accessibilityRole="button" accessibilityLabel={[t('home.plus'), t('home.proCard'), trialLine, ctaLabel].filter(Boolean).join(', ')} onPress={() => router.push('/paywall')} style={{ flex: 1 }}>
      <View style={[dashed, { flexGrow: 1, minHeight: 76, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8, marginEnd: 3, marginBottom: 3 }]}>
        <Text variant="bodyBold">{t('home.plus')}</Text>
        <Text variant="small" tone="soft" style={{ fontSize: 12, lineHeight: 16 }}>{t('home.proCard')}</Text>
        {trialLine ? <Text variant="small" tone="accent" style={{ fontSize: 12, lineHeight: 16, fontFamily: 'CourierPrime_700Bold' }}>{trialLine}</Text> : null}
      </View>
    </Press>
  );

  /** Tiles two to a row (one with very large text). A short last row keeps its width. */
  const grid = (cells: React.ReactNode[]) => {
    const per = oneColumn ? 1 : 2;
    const rows: React.ReactNode[] = [];
    for (let i = 0; i < cells.length; i += per) {
      const row = cells.slice(i, i + per);
      rows.push(
        <View key={i} style={{ flexDirection: 'row', alignItems: 'stretch', gap: 9 }}>
          {row}
          {row.length < per ? <View style={{ flex: 1 }} /> : null}
        </View>,
      );
    }
    return <View style={{ gap: 9 }}>{rows}</View>;
  };

  /** The calm view: four big rows in plain words, and only rows that work for this person. It never sells. */
  const calmRows = () => {
    const byId = new Map(openTasks(isPro).map((x) => [x.id, x] as const));
    let ids = calmTasks(profile, [...byId.keys()], space);
    if (lead) {
      const mine = new Set(tabTools(lead, [], availableModules().map((m) => m.id)));
      const inView = [...byId.values()].filter((x) => mine.has(x.module)).map((x) => x.id);
      if (inView.length) ids = inView;
    }
    return (
      <View style={{ gap: 9 }}>
        {ids.map((id) => {
          const task = byId.get(id)!;
          const m = getModule(task.module);
          return (
            <View key={id} style={{ flexDirection: 'row' }}>
              <ToolTile art={task.art ?? m.id} name={t(task.titleKey)} blurb={t(m.titleKey)} fill={toolFillOf(m.id, fill)} onPress={() => openTask(task)} />
            </View>
          );
        })}
        <Text variant="small" tone="soft">{t('home.calmRest')}</Text>
      </View>
    );
  };

  const groups = homeGroups(profile, space, lead, availableModules());

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScreenBackground />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40, gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', rowGap: 8, minHeight: 56, marginBottom: -10 }}>
          <Text variant="h1" numberOfLines={1} accessibilityRole="header" accessibilityLabel={t('home.wordmark')} maxFontSizeMultiplier={1.3} style={{ fontSize: 28, lineHeight: 32, marginEnd: 8 }}>
            <Text variant="h1" maxFontSizeMultiplier={1.3} style={{ fontSize: 28, lineHeight: 32, color: palette.brandRose }}>{t('home.wordmark').slice(0, 1)}</Text>
            {t('home.wordmark').slice(1)}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginStart: 'auto' }}>
            <Press sink kind="open" accessibilityRole="button" accessibilityLabel={t('home.numberHelp')} onPress={openNumberHelp} style={{ minHeight: geometry.hit }}>
              <HardBox fill={palette.butter} shadow={geometry.shadow.pill} radius={geometry.radius.pill} style={{ minHeight: geometry.hit, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 }}>
                <Icon name="numberline" color={palette.ink} />
                <Text variant="bodyBold" numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontSize: 13, lineHeight: 18 }}>{t('home.numberHelp')}</Text>
              </HardBox>
            </Press>
            <IconButton icon="settings" label={t('home.settings')} onPress={() => router.push('/settings')} />
          </View>
        </View>

        {/* looks like the field it opens */}
        <Press sink kind="open" accessibilityRole="button" accessibilityLabel={t('search.placeholder')} onPress={() => router.push('/search' as never)}>
          <HardBox style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 }}>
            <Icon name="search" />
            <Text variant="body" tone="soft" style={{ flex: 1 }}>{t('search.placeholder')}</Text>
          </HardBox>
        </Press>

        {last ? (
          <Press
            kind="open"
            accessibilityRole="button"
            accessibilityLabel={t('home.pickUpLabel', { sum: `${last.expr} = ${last.answer}` })}
            // the sum travels as a route param, so the calculator opens on it
            onPress={() => router.push({ pathname: '/calculator', params: { expr: last.expr } } as never)}
            style={[dashed, { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, marginEnd: 3 }]}
          >
            <Icon name="history" />
            <Text variant="small" tone="soft" style={{ fontSize: 12, fontFamily: 'CourierPrime_700Bold' }}>{t('home.pickUp')}</Text>
            {/* a sum reads left to right in every language */}
            <Text variant="bodyBold" numberOfLines={1} style={{ flex: 1, writingDirection: 'ltr' }}>{`${last.expr} = ${last.answer}`}</Text>
            <Chevron />
          </Press>
        ) : null}

        {assist ? calmRows() : groups.map((g, i) => (
          <Enter key={g.group} index={i}>
            <View style={{ gap: 8 }}>
              <GroupLabel>{t(`modules.group.${g.group === 'study' ? 'studyShort' : 'everyday'}`)}</GroupLabel>
              {grid([...g.modules.map(tile), ...(g.group === 'study' && !isPro ? [proCard] : [])])}
            </View>
          </Enter>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
