import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { HELP_AIDS, type HelpAid } from '../src/features/numberHelp';
import { geometry, palette, toolFills } from '../src/design/tokens';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { numberWords, hasNumberWords, NumberLineView, numberLine, writeWhole } from '../src/modules/assist';
import { ModuleHeader } from '../src/modules/switcher/ModuleHeader';
import { Card, Icon, IconButton, OnFill, Press, Sheet, Text, useTheme } from '../src/ui';
import { ScreenBackground } from '../src/ui/Gradient';

const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;
const TRACK_W = 54;
const KNOB = 20;

/** The house switch: 54 x 32 pill, ink border, blue when on. Drawn only: the row around it is the control. */
function Switch({ on }: { on: boolean }) {
  const { t, accent } = useTheme();
  return (
    <View style={{ width: TRACK_W, height: 32, borderRadius: 16, borderWidth: geometry.border, borderColor: palette.ink, backgroundColor: on ? accent : t.surface, justifyContent: 'center' }}>
      {/* a margin, not a transform: it follows the layout direction by itself */}
      <View style={{ marginStart: on ? TRACK_W - KNOB - 7 : 3, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: on ? palette.paper : t.ink }} />
    </View>
  );
}

/** A small box on a pastel, for the samples. */
function Chip({ fill, children, width }: { fill: string; children: React.ReactNode; width?: number }) {
  return (
    <View style={{ minWidth: width, minHeight: 26, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', borderWidth: geometry.border, borderColor: palette.ink, backgroundColor: fill }}>
      <OnFill.Provider value>{children}</OnFill.Provider>
    </View>
  );
}

const Small = ({ children }: { children: string }) => <Text variant="micro" maxFontSizeMultiplier={1.2} style={[DIG, { textAlign: 'center' }]}>{children}</Text>;

/** One tiny picture of what each aid looks like, in the reader's own number format. */
function Sample({ aid }: { aid: HelpAid }) {
  const { t, i18n: live } = useTranslation();
  const { accentInk, fill, t: th } = useTheme();
  const syntax = useMemo(() => resolveNumberSyntax(live.language), [live.language]);
  const n = (digits: string) => writeWhole(digits, syntax);
  switch (aid) {
    case 'words': {
      const words = numberWords({ kind: 'decimal', negative: false, int: '2000', frac: '' }, live.language);
      return words ? <Small>{words.replace(' ', '\n')}</Small> : null;
    }
    case 'bands':
      return (
        <View {...({ dir: 'ltr' } as object)} style={{ flexDirection: 'row', columnGap: 3, direction: 'ltr' }}>
          <Chip fill={palette.cream} width={24}><Small>{n('2')}</Small></Chip>
          <Chip fill={palette.blueFill} width={40}><Small>{n('437')}</Small></Chip>
        </View>
      );
    case 'rough':
      return (
        <View style={{ alignItems: 'center', rowGap: 2 }}>
          <Small>{t('assist.about', { n: n('400') })}</Small>
          <NumberLineView line={numberLine(400)!} syntax={syntax} width={20} />
        </View>
      );
    case 'say':
      return <Icon name="speaker" />;
    case 'keys':
      return (
        <Chip fill={fill} width={56}>
          <Text variant="bodyBold" maxFontSizeMultiplier={1.2} style={DIG}>×</Text>
          <Text variant="micro" maxFontSizeMultiplier={1.2}>{t('assist.key.times')}</Text>
        </Chip>
      );
    case 'copy':
      return <Small>{`${n('1234')}\n${n('1243')}?`}</Small>;
    case 'steps':
      return (
        <View style={{ minHeight: 30, paddingHorizontal: 8, justifyContent: 'center', borderWidth: geometry.border, borderColor: th.border, backgroundColor: accentInk }}>
          <Text variant="micro" maxFontSizeMultiplier={1.2} style={[DIG, { color: th.onAccent }]}>{t('numberHelp.next')}</Text>
        </View>
      );
  }
}

/**
 * Number help: one home for the support. One switch for everything, then each aid on its own with a small sample.
 * With the master off the rows stay where they are, dimmed, so it is clear what turning it on would add.
 */
export default function NumberHelp() {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  const language = useSettings((s) => s.language) ?? i18n.language;
  const on = useSettings((s) => s.numberHelp);
  const aids = useSettings((s) => s.helpAids);
  const calm = useSettings((s) => s.assist);
  const set = useSettings((s) => s.set);
  const [about, setAbout] = useState(false);
  // words are spelled in English only: elsewhere the row is not offered at all
  const rows = HELP_AIDS.filter((a) => a !== 'words' || hasNumberWords(language));

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScreenBackground />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 32 }}>
        <ModuleHeader title={t('numberHelp.title')} action={<IconButton icon="help" onPress={() => setAbout(true)} label={t('numberHelp.aboutLabel')} testID="header-help" />} />
        <Text variant="small" tone="soft" style={{ marginBottom: 12 }}>{t('numberHelp.intro')}</Text>

        <Press
          sink
          kind="select"
          onPress={() => set({ numberHelp: !on })}
          accessibilityRole="switch"
          accessibilityState={{ checked: on }}
          accessibilityLabel={t('numberHelp.title')}
          accessibilityHint={t(on ? 'numberHelp.masterOn' : 'numberHelp.masterOff')}
          testID="help-master"
          style={{ marginBottom: 12 }}
        >
          <Card fill={toolFills.school!} style={{ minHeight: 72, flexDirection: 'row', alignItems: 'center', columnGap: 12, paddingHorizontal: 12, paddingVertical: 10 }}>
            <View style={{ flex: 1 }}>
              <Text variant="bodyBold">{t('numberHelp.title')}</Text>
              <Text variant="micro">{t(on ? 'numberHelp.masterOn' : 'numberHelp.masterOff')}</Text>
            </View>
            <Switch on={on} />
          </Card>
        </Press>

        {calm ? <Text variant="small" tone="soft" style={{ marginBottom: 12 }}>{t('numberHelp.calm')}</Text> : null}

        <View style={{ borderWidth: geometry.border, borderColor: th.border, backgroundColor: th.surface }}>
          {rows.map((a, i) => (
            <Press
              key={a}
              kind="select"
              disabled={!on}
              onPress={() => set({ helpAids: { ...aids, [a]: !aids[a] } })}
              accessibilityRole="switch"
              accessibilityState={{ checked: aids[a], disabled: !on }}
              accessibilityLabel={t(`numberHelp.aid.${a}.name`)}
              accessibilityHint={t(`numberHelp.aid.${a}.line`)}
              testID={`help-aid-${a}`}
              style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8, minHeight: 56, paddingStart: 12, paddingEnd: 10, paddingVertical: 6, borderTopWidth: i ? 2 : 0, borderColor: th.dotInactive, opacity: on ? 1 : 0.45 }}
            >
              <View style={{ flex: 1 }}>
                <Text variant="small" style={DIG}>{t(`numberHelp.aid.${a}.name`)}</Text>
                <Text variant="micro" tone="soft">{t(`numberHelp.aid.${a}.line`)}</Text>
              </View>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ minWidth: 84, alignItems: 'center', justifyContent: 'center' }}>
                <Sample aid={a} />
              </View>
              <Switch on={aids[a]} />
            </Press>
          ))}
        </View>

        <Press
          onPress={() => router.push('/calculator')}
          accessibilityRole="button"
          accessibilityLabel={t('numberHelp.tryIt')}
          testID="help-try"
          style={{ marginTop: 12, minHeight: 48, flexDirection: 'row', alignItems: 'center', columnGap: 10, paddingHorizontal: 12, borderWidth: geometry.border, borderStyle: 'dashed', borderColor: th.border }}
        >
          <Text variant="small" style={[DIG, { flex: 1 }]}>{t('numberHelp.tryIt')}</Text>
          <Icon name="chev-right" />
        </Press>
        <Text variant="micro" tone="soft" style={{ marginTop: 12, textAlign: 'center' }}>{t('numberHelp.promise')}</Text>
      </ScrollView>

      <Sheet visible={about} onClose={() => setAbout(false)} title={t('numberHelp.about.title')}>
        {(['adds', 'where', 'choose'] as const).map((k) => (
          <Text key={k} variant="body" style={{ marginTop: 12 }}>{t(`numberHelp.about.${k}`)}</Text>
        ))}
      </Sheet>
    </SafeAreaView>
  );
}
