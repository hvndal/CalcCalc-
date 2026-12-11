import React, { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Rat } from '../src/engine/rat';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { parseIngredientLine, scaleLine, toKitchenFraction } from '../src/engine/cooking';
import { formatKitchen } from '../src/ui/kitchenFormat';
import { gramsForLine, kitchenProfile } from '../src/features/cooking';
import { ModuleHeader } from '../src/modules/switcher/ModuleHeader';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { Card, Key, Pill, Text, useTheme, withTool, ToolTitle } from '../src/ui';
import { geometry } from '../src/design/tokens';
import { shotEnum, shotNum, shotStr } from '../src/shot/params';
import { useMode } from '../src/features/mode';


function Cooking() {
  const { t } = useTranslation();
  const { t: th, fill } = useTheme();
  const [text, setText] = useState(() => shotStr('recipe', t('cooking.sample')));
  const [from, setFrom] = useState(shotNum('from', 4));
  const [to, setTo] = useState(shotNum('to', 6));
  const [grams, setGrams] = useState(shotEnum('grams', ['0', '1'] as const, '0') === '1');
  const region = useSettings((s) => s.region);
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const profile = useMemo(() => kitchenProfile(region, lang), [region, lang]);
  // read amounts the way this language writes them (2,5 dl in Finnish is two and a half)
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);

  const { space, calm } = useMode();
  const factor = useMemo(() => Rat.of(to, from), [to, from]);
  // the recipe as written, kept beside the scaled one so study and calm can show where each amount came from
  const written = useMemo(() => text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => parseIngredientLine(syntax.decimal === ',' ? l.replace(/(\d)\.(\d)/g, '$1,$2') : l, syntax)), [text, syntax]); // a pasted 1.5 still reads as one and a half
  const lines = useMemo(() => written.map((l) => scaleLine(l, factor)), [written, factor]);
  const kitchen = (q: Rat) => formatKitchen(toKitchenFraction(q));
  const times = kitchen(factor);
  const showFrom = (calm || space === 'study') && from !== to;
  // cups to grams: only volumes of ingredients the density table knows; the rest stay as written
  const weights = useMemo(() => (grams ? lines.map((l) => gramsForLine(l, profile)) : null), [grams, lines, profile]);
  const anyUnknown = weights?.some((w) => w.kind === 'unknown') ?? false;

  const stepper = (label: string, v: number, set: (n: number) => void) => (
    <View style={{ flex: 1 }}>
      <Text variant="small" tone="soft">{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 56 }}>
        <Key label="−" onPress={() => set(Math.max(1, v - 1))} accessibilityLabel={`${label} −`} />
        <Text variant="h2" style={{ minWidth: 40, textAlign: 'center', fontFamily: 'CourierPrime_700Bold' }}>{v}</Text>
        <Key label="+" onPress={() => set(Math.min(99, v + 1))} accessibilityLabel={`${label} +`} />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <ModuleHeader moduleId="cooking" onExample={(ex) => setText(ex.text)} />
        <ToolTitle title={t('cooking.title')} moduleId="cooking" />
        <Text variant="small" tone="soft" style={{ marginBottom: 6 }}>{t('cooking.paste')}</Text>
        <TextInput
          multiline
          value={text}
          onChangeText={setText}
          autoCorrect={false}
          accessibilityLabel={t('cooking.paste')}
          style={{
            minHeight: 120,
            borderWidth: geometry.border,
            borderColor: th.border,
            backgroundColor: th.surface,
            color: th.ink,
            padding: 12,
            fontFamily: 'CourierPrime_400Regular',
            fontSize: 15,
            textAlignVertical: 'top',
          }}
        />
        <View style={{ flexDirection: 'row', marginTop: 16 }}>
          {stepper(t('cooking.from'), from, setFrom)}
          {stepper(t('cooking.servings'), to, setTo)}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
          <Pill label={t('cooking.grams')} selected={grams} onPress={() => setGrams((g) => !g)} />
        </View>
        {showFrom ? (
          <Text variant="small" tone="soft" style={{ marginTop: 6 }}>
            {calm ? t('cooking.sayFactor', { from, to, times }) : t('cooking.factor', { from, to, times })}
          </Text>
        ) : null}
        <Card fill={fill} style={{ padding: 16, marginTop: 4 }}>
          {lines.map((l, i) => {
            const was = showFrom && written[i].qty ? kitchen(written[i].qty!) : null;
            const w = weights?.[i];
            const amount = `${l.qty ? formatKitchen(toKitchenFraction(l.qty)) : ''}${l.qtyMax ? `–${formatKitchen(toKitchenFraction(l.qtyMax))}` : ''}`;
            return (
              <View key={i} style={{ flexDirection: 'row', paddingVertical: 4 }}>
                {w?.kind === 'grams' ? (
                  <>
                    {/* densities are typical values, so a weight is always "about" */}
                    <Text variant="bodyBold" style={{ minWidth: 72, marginEnd: 8 }}>
                      ≈ {String(w.g)}{w.gMax !== null && w.gMax !== w.g ? `–${String(w.gMax)}` : ''} g
                    </Text>
                    <Text variant="body" style={{ flex: 1 }}>
                      {l.name}
                      <Text variant="small" tone="soft">  {amount} {l.unit}</Text>
                    </Text>
                  </>
                ) : (
                  <>
                    <Text variant="bodyBold" style={{ minWidth: 72, marginEnd: weights ? 8 : 0 }}>{amount}</Text>
                    <Text variant="body" style={{ flex: 1 }}>
                      {l.unit ? `${l.unit} ` : ''}
                      {l.name}
                      {w?.kind === 'unknown' ? ' *' : ''}
                      {was ? <Text variant="small" tone="soft">{'  '}{calm ? t('cooking.was', { was }) : `${was} × ${times}`}</Text> : null}
                    </Text>
                  </>
                )}
              </View>
            );
          })}
        </Card>
        {anyUnknown ? (
          <Text variant="small" tone="soft" style={{ marginTop: 10 }}>* {t('cooking.noDensity')}</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

export default withTool('cooking', Cooking);
