import React, { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Rat } from '../src/engine/rat';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { DENSITIES, parseIngredientLine, scaleLine, toKitchenFraction } from '../src/engine/cooking';
import { formatKitchen } from '../src/ui/kitchenFormat';
import { gramsForLine, kitchenProfile } from '../src/features/cooking';
import { ModuleHeader } from '../src/modules/switcher/ModuleHeader';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { Card, Key, Pill, ResultLand, ShareLink, Stepper, Text, useTheme, withTool, ToolTitle } from '../src/ui';
import { CupRow } from '../src/ui/Cup';
import { useSettled } from '../src/ui/Receipt';
import { getModule } from '../src/modules/registry';
import type { ModuleExample } from '../src/modules/examples';
import { geometry } from '../src/design/tokens';
import { shotEnum, shotNum, shotStr } from '../src/shot/params';
import { useMode } from '../src/features/mode';
import type { ShareCard } from '../src/features/share';


/** A small pill that says something about a line (where its grams come from, or that it stays as written). Not a button. */
function Tag({ label }: { label: string }) {
  const { t: th } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      style={{ alignSelf: 'flex-start', marginTop: 3, paddingHorizontal: 8, paddingVertical: 1, borderRadius: geometry.radius.pill, borderWidth: geometry.borderThin, borderColor: th.border }}
    >
      <Text variant="micro" tone="soft">{label}</Text>
    </View>
  );
}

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

  // an example (from the "?" sheet, a task on Home, or the empty state below) fills the recipe the same way
  const applyExample = (ex: ModuleExample) => setText(ex.text);
  const firstExample = (): ModuleExample => {
    const key = getModule('cooking').examples[0];
    return { index: 0, key, text: t(key) };
  };
  // the result lands when the scale, the grams switch or the (paused) recipe changes, not on every keystroke
  const settledText = useSettled(text, 450);
  const landKey = `${from}|${to}|${grams}|${settledText}`;

  // what a share carries: each scaled line as it is shown
  const shareLines = lines.map((l, i) => {
    const w = weights?.[i];
    const amount = `${l.qty ? formatKitchen(toKitchenFraction(l.qty)) : ''}${l.qtyMax ? `–${formatKitchen(toKitchenFraction(l.qtyMax))}` : ''}`;
    const value = w?.kind === 'grams'
      ? `≈ ${String(w.g)}${w.gMax !== null && w.gMax !== w.g ? `–${String(w.gMax)}` : ''} g ${l.name}`
      : `${amount} ${l.unit ?? ''} ${l.name}`.replace(/\s+/g, ' ').trim();
    return { value };
  });
  const share: ShareCard | null = lines.length
    ? { tool: 'cooking', title: t('cooking.share'), lines: shareLines, note: from !== to ? t('cooking.factor', { from, to, times }) : undefined }
    : null;

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <ModuleHeader moduleId="cooking" onExample={applyExample} />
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
          <Stepper label={t('cooking.from')} value={from} onChange={setFrom} />
          <Stepper label={t('cooking.servings')} value={to} onChange={setTo} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
          <Pill label={t('cooking.grams')} selected={grams} onPress={() => setGrams((g) => !g)} />
        </View>
        {showFrom ? (
          <Text variant="small" tone="soft" style={{ marginTop: 6 }}>
            {calm ? t('cooking.sayFactor', { from, to, times }) : t('cooking.factor', { from, to, times })}
          </Text>
        ) : null}
        {lines.length === 0 ? (
          <Card fill={fill} style={{ padding: 16, marginTop: 4 }}>
            <Text variant="body" tone="soft" style={{ marginBottom: 12 }}>{t('cooking.empty')}</Text>
            <View style={{ height: 56, flexDirection: 'row' }}>
              <Key kind="primary" feelKind="select" label={t('cooking.tryExample')} onPress={() => applyExample(firstExample())} />
            </View>
          </Card>
        ) : (
          <>
            <ResultLand resultKey={landKey} skipOn={`${from}|${to}|${grams}|${text}`} minHeight={72}>
              <Card fill={fill} style={{ padding: 16, marginTop: 4 }}>
                {lines.map((l, i) => {
                  const was = showFrom && written[i].qty ? kitchen(written[i].qty!) : null;
                  const w = weights?.[i];
                  const amount = `${l.qty ? formatKitchen(toKitchenFraction(l.qty)) : ''}${l.qtyMax ? `–${formatKitchen(toKitchenFraction(l.qtyMax))}` : ''}`;
                  const gPerCup = w?.kind === 'grams' ? DENSITIES[w.density]?.gPerCup : undefined;
                  return (
                    <View key={i} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4 }}>
                      {w?.kind === 'grams' ? (
                        <>
                          {/* densities are typical values, so a weight is always "about" */}
                          <Text variant="bodyBold" style={{ minWidth: 72, marginEnd: 8 }}>
                            ≈ {String(w.g)}{w.gMax !== null && w.gMax !== w.g ? `–${String(w.gMax)}` : ''} g
                          </Text>
                          <View style={{ flex: 1 }}>
                            <Text variant="body">
                              {l.name}
                              <Text variant="small" tone="soft">  {amount} {l.unit}</Text>
                            </Text>
                            {gPerCup ? <Tag label={t('cooking.densityOf', { g: String(gPerCup.round()) })} /> : null}
                          </View>
                        </>
                      ) : (
                        <>
                          <Text variant="bodyBold" style={{ minWidth: 72, marginEnd: weights ? 8 : 0 }}>{amount}</Text>
                          <View style={{ flex: 1 }}>
                            <Text variant="body">
                              {l.unit ? `${l.unit} ` : ''}
                              {l.name}
                              {was ? <Text variant="small" tone="soft">{'  '}{calm ? t('cooking.was', { was }) : `${was} × ${times}`}</Text> : null}
                            </Text>
                            {w?.kind === 'unknown' ? <Tag label={t('cooking.tagAsWritten')} /> : null}
                          </View>
                        </>
                      )}
                      <CupRow qty={l.qty ? l.qty.toNumber() : null} unit={l.unit} />
                    </View>
                  );
                })}
              </Card>
            </ResultLand>
            <View style={{ alignItems: 'flex-end', marginTop: 4 }}>
              <ShareLink card={share} />
            </View>
            {anyUnknown ? (
              <Text variant="small" tone="soft" style={{ marginTop: 6 }}>{t('cooking.noDensity')}</Text>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

export default withTool('cooking', Cooking);
