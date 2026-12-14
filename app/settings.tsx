import React, { useMemo, useState } from 'react';
import { Image, ScrollView, TextInput, View } from 'react-native';
import { Press } from '../src/ui/Press';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { colorways, geometry, palette, type ColorwayId } from '../src/design/tokens';
import { SUPPORTED } from '../src/i18n';
import { filterLanguages, languageLabel } from '../src/i18n/languageNames';
import { canChangeIcon, currentIcon, setIcon } from '../src/feel/appIcon';
import { usePro } from '../src/state/pro';
import { useMode } from '../src/features/mode';
import { SPACES } from '../src/features/profile';
import { useSettings, type ThemeChoice } from '../src/state/settings';
import { Card, Pill, Row, Screen, Text, useTheme } from '../src/ui';

const REGIONS = ['us', 'uk', 'au', 'ca', 'nz', 'metric', 'jp'] as const;
const REGION_KEY: Record<(typeof REGIONS)[number], string> = {
  us: 'settings.regionUs', uk: 'settings.regionUk', au: 'settings.regionAu', ca: 'settings.regionCa',
  nz: 'settings.regionNz', metric: 'settings.regionMetric', jp: 'settings.regionJp',
};
const THEMES: { id: ThemeChoice; key: string }[] = [
  { id: 'system', key: 'settings.themeSystem' },
  { id: 'paper', key: 'settings.themePaper' },
  { id: 'carbon', key: 'settings.themeCarbon' },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 20 }}>
      <Text variant="h3" accessibilityRole="header" style={{ marginBottom: 6 }}>{title}</Text>
      {children}
    </View>
  );
}

function LanguagePicker() {
  const { t } = useTranslation();
  const { t: th, fill } = useTheme();
  const language = useSettings((s) => s.language);
  const [q, setQ] = useState('');
  const codes = useMemo(() => filterLanguages(SUPPORTED, q), [q]);
  const row = (code: string | null, label: string) => {
    const selected = language === code;
    return (
      <Press
        key={code ?? 'auto'}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={label}
        onPress={() => useSettings.getState().set({ language: code })}
        style={{
          minHeight: geometry.hit, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          paddingHorizontal: 12, backgroundColor: selected ? fill : 'transparent',
          borderBottomWidth: 1, borderBottomColor: th.dotInactive,
        }}
      >
        {/* the selected row is a pastel fill in both themes, so its label takes the dark ink (ink on each fill is contrast-checked) */}
        <Text variant="body" style={selected ? { color: palette.ink } : undefined}>{label}</Text>
        {selected ? <Text variant="bodyBold" tone="accent" accessibilityLabel={t('settings.selected')}>✓</Text> : <View />}
      </Press>
    );
  };
  return (
    <>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder={t('settings.search')}
        placeholderTextColor={th.inkSoft}
        accessibilityLabel={t('settings.search')}
        autoCorrect={false}
        autoCapitalize="none"
        style={{
          minHeight: geometry.hit, borderWidth: geometry.border, borderColor: th.border, backgroundColor: th.surface,
          color: th.ink, paddingHorizontal: 12, fontFamily: 'CourierPrime_400Regular', fontSize: 15, marginBottom: 8,
        }}
      />
      <View style={{ borderWidth: geometry.border, borderColor: th.border, backgroundColor: th.surface, maxHeight: 264 }}>
        <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {!q.trim() ? row(null, t('settings.languageAuto')) : null}
          {codes.map((c) => row(c, languageLabel(c)))}
          {codes.length === 0 ? <Text variant="small" tone="soft" style={{ padding: 12 }}>{t('settings.noMatch')}</Text> : null}
        </ScrollView>
      </View>
      {SUPPORTED.length > 1 || (language && language !== 'en') ? (
        <Text variant="small" tone="soft" style={{ marginTop: 8 }}>{t('settings.machineNote')}</Text>
      ) : null}
    </>
  );
}

function Swatch({ id }: { id: ColorwayId }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const cw = colorways[id];
  const selected = useSettings((s) => s.colorway) === id;
  const isPro = usePro((s) => s.isPro);
  const locked = cw.pro && !isPro;
  const label = t(`settings.cw_${id}`);
  return (
    <Press
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={locked ? `${label}, ${t('settings.proTag')}` : label}
      onPress={() => (locked ? router.push('/paywall') : useSettings.getState().set({ colorway: id }))}
      style={{ width: '33.33%', padding: 4, minHeight: geometry.hit }}
    >
      <Card fill={cw.fill} shadow={3} style={{ padding: 10, minHeight: 84, justifyContent: 'space-between', borderColor: th.border, borderWidth: selected ? 4 : geometry.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 18, height: 18, backgroundColor: cw.accent, borderWidth: 2, borderColor: th.border }} />
          {selected ? <Text variant="bodyBold" style={{ marginStart: 6, color: '#1C1B1A' }}>✓</Text> : null}
        </View>
        <Text variant="small" style={{ color: '#1C1B1A' }}>{label}</Text>
        {locked ? <Text variant="micro" style={{ color: '#1C1B1A' }}>{t('settings.proTag')}</Text> : null}
      </Card>
    </Press>
  );
}

const ICON_PICTURES: Record<ColorwayId, number> = {
  zine: require('../assets/icons/zine.png'),
  blueprint: require('../assets/icons/blueprint.png'),
  strawberry: require('../assets/icons/strawberry.png'),
  mint: require('../assets/icons/mint.png'),
  butter: require('../assets/icons/butter.png'),
  slate: require('../assets/icons/slate.png'),
};

/** One Home Screen icon per colourway. The phone keeps the choice; we only ask it. */
function AppIcons() {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const isPro = usePro((s) => s.isPro);
  const [current, setCurrent] = useState<ColorwayId>(() => currentIcon());
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
      {(Object.keys(colorways) as ColorwayId[]).map((id) => {
        const selected = current === id;
        const locked = colorways[id].pro && !isPro;
        const label = t(`settings.cw_${id}`);
        return (
          <Press
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={locked ? `${label}, ${t('settings.proTag')}` : label}
            onPress={() => (locked ? router.push('/paywall') : void setIcon(id).then(setCurrent))}
            style={{ width: '33.33%', padding: 4, minHeight: geometry.hit, alignItems: 'center' }}
          >
            <Image
              source={ICON_PICTURES[id]}
              accessibilityIgnoresInvertColors
              style={{ width: 68, height: 68, borderRadius: 16, borderColor: th.border, borderWidth: selected ? 4 : geometry.border }}
            />
            <Text variant="small" style={{ marginTop: 4 }}>{selected ? `✓ ${label}` : label}</Text>
            {locked ? <Text variant="micro" tone="soft">{t('settings.proTag')}</Text> : null}
          </Press>
        );
      })}
    </View>
  );
}

export default function Settings() {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const region = useSettings((s) => s.region);
  const theme = useSettings((s) => s.theme);
  const isPro = usePro((s) => s.isPro);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const set = useSettings.getState().set;
  const assist = useSettings((s) => s.assist);
  const sound = useSettings((s) => s.sound);
  const haptics = useSettings((s) => s.haptics);
  const { space } = useMode();

  return (
    <Screen title={t('settings.title')}>
      <Section title={t('settings.pro')}>
        <Press accessibilityRole="button" accessibilityLabel={t('settings.pro')} onPress={() => (isPro ? undefined : router.push('/paywall'))}>
          <Card fill={fill} style={{ padding: 14, minHeight: geometry.hit }}>
            <Text variant="bodyBold">{t('settings.pro')}</Text>
            <Text variant="small" tone="soft">{isPro ? t('settings.proActive') : t('settings.proGet')}</Text>
          </Card>
        </Press>
      </Section>

      <Section title={t('settings.setup')}>
        {/* the same two choices as the tabs on Home, for someone looking for them here */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
          {SPACES.map((sp, i) => (
            <React.Fragment key={sp}>
              {i ? <View style={{ width: 8 }} /> : null}
              <Pill label={t(`home.space.${sp}`)} selected={space === sp} onPress={() => set({ space: sp })} />
            </React.Fragment>
          ))}
        </View>
        <Text variant="small" tone="soft" style={{ marginBottom: 10 }}>{t(`home.about.${space}`)}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
          <Pill label={t('settings.calmOn')} selected={assist} onPress={() => set({ assist: true })} />
          <View style={{ width: 8 }} />
          <Pill label={t('settings.calmOff')} selected={!assist} onPress={() => set({ assist: false })} />
        </View>
        <Text variant="small" tone="soft" style={{ marginBottom: 8 }}>{t('settings.calmBody')}</Text>
        <Press accessibilityRole="button" onPress={() => router.push('/onboarding?edit=1' as never)} style={{ minHeight: geometry.hit, justifyContent: 'center' }}>
          <Text variant="small" tone="accent">{t('settings.setupChange')}</Text>
        </Press>
      </Section>

      <Section title={t('settings.feel')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
          <Pill label={t('settings.sound')} selected={sound} onPress={() => set({ sound: !sound })} />
          <View style={{ width: 8 }} />
          <Pill label={t('settings.haptics')} selected={haptics} onPress={() => set({ haptics: !haptics })} />
        </View>
        <Text variant="small" tone="soft">{t('settings.feelBody')}</Text>
      </Section>

      <Section title={t('settings.language')}>
        <LanguagePicker />
      </Section>

      <Section title={t('settings.region')}>
        <Row>
          <Pill label={t('settings.regionAuto')} selected={region === null} onPress={() => set({ region: null })} />
          {REGIONS.map((r) => (
            <Pill key={r} label={t(REGION_KEY[r])} selected={region === r} onPress={() => set({ region: r })} />
          ))}
        </Row>
      </Section>

      <Section title={t('settings.theme')}>
        <Row>
          {THEMES.map((o) => (
            <Pill key={o.id} label={t(o.key)} selected={theme === o.id} onPress={() => set({ theme: o.id })} />
          ))}
        </Row>
      </Section>

      <Section title={t('settings.colorway')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
          {(Object.keys(colorways) as ColorwayId[]).map((id) => <Swatch key={id} id={id} />)}
        </View>
      </Section>

      {canChangeIcon() ? (
        <Section title={t('settings.appIcon')}>
          <AppIcons />
        </Section>
      ) : null}

      <Section title={t('settings.about')}>
        <Text variant="body">{t('app.name')}</Text>
        <Text variant="small" tone="soft">{t('app.tagline')}</Text>
        <Text variant="small" tone="soft" style={{ fontFamily: 'CourierPrime_700Bold', marginTop: 4 }}>{t('settings.version', { v: version })}</Text>
      </Section>
    </Screen>
  );
}
