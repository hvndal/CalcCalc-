import React, { useMemo, useState } from 'react';
import { AccessibilityInfo, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { calculate } from '../src/engine/parse';
import { formatValue } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { shotStr } from '../src/shot/params';
import { geometry } from '../src/design/tokens';
import { ModuleHeader } from '../src/modules/switcher/ModuleHeader';
import { Art, Card, DecimalView, Key, Press, ShareLink, Text, useTheme, withTool } from '../src/ui';
import { decimalSpoken } from '../src/ui/decimalText';
import type { ShareCard } from '../src/features/share';
import { ExactView } from '../src/ui/Fraction';
import { Land } from '../src/ui/Motion';
import { feel } from '../src/feel/feel';
import { fitExactSize } from '../src/ui/fitExact';
import { useMode } from '../src/features/mode';
import { StepsLink, useSteps, WorkingLines } from '../src/modules/steps/Steps';
import { ballparkText, whyCardFor, type WhyCard } from '../src/modules/assist';
import { WhySheet } from '../src/modules/assist/WhySheet';

/** Calm view: the word printed under each of these keys (assist.key.*). Keys not listed get no word. */
const KEY_WORD: Record<string, string> = { '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divide', '/': 'over', '%': 'percent', '( )': 'brackets', '=': 'equals', AC: 'clear' };

/** `tw`: set the label in the typewriter face (in the pixel face "AC" reads as "A0" and "( )" as "{ }"). */
type KeyDef = { l: string; ins?: string; kind?: 'num' | 'op' | 'primary' | 'ghost'; fn?: 'ac' | 'del' | 'eq' | 'mixed'; tw?: boolean };

function Calculator() {
  const { t } = useTranslation();
  const { fill } = useTheme();
  const lang = useSettings((s) => s.language) ?? i18n.language;
  const syntax = useMemo(() => resolveNumberSyntax(lang), [lang]);
  const [expr, setExpr] = useState(shotStr('expr', '1/3 + 1/6'));
  const [mixed, setMixed] = useState(false);
  const [committed, setCommitted] = useState(false);
  // the sum behind the answer on screen, kept after "=" so its working can still be shown
  const [lastSum, setLastSum] = useState('');
  const [landed, setLanded] = useState(0); // counts presses of = that gave an answer; the answer lands each time
  const [why, setWhy] = useState<{ symbol: string; why: WhyCard } | null>(null);
  const mode = useMode();

  const res = useMemo(() => calculate(expr, { syntax }), [expr, syntax]);
  const shown = res.ok ? formatValue(res.value, syntax, { mixed }) : null;
  const steps = useSteps(committed ? lastSum : expr, syntax);
  // study writes the working into the display; calm adds a rough answer beside the exact one
  const working = mode.space === 'study' && steps && !committed ? steps : null;
  const rough = mode.calm && res.ok ? ballparkText(res.value, syntax) : null;

  // the share card shows what the display shows: the sum as typed, the exact answer, its decimal
  const share: ShareCard | null = shown && expr.trim() ? {
    tool: 'calculator',
    title: t('tools.calculator.name'),
    lines: [
      ...(committed ? [] : [{ value: expr }]),
      { label: committed ? undefined : t('calc.answer'), value: shown.plain, big: true },
    ],
  } : null;

  // a long answer gets smaller digits so none are cut off; past the smallest size it scrolls sideways
  const { width } = useWindowDimensions();
  const displayWidth = Math.min(width, 520) - 40 - 32 - 9; // screen padding, card padding, border and shadow
  const exactSize = shown ? fitExactSize(shown.exact, 40, displayWidth) : 40;
  const shareSize = shown ? fitExactSize(shown.exact, 34, Math.min(360, width - 40) - 65 - (committed ? 0 : 76)) : 34;

  const roomForArt = !working && expr.length <= 14 && (shown?.plain.length ?? 0) <= 9;

  const dec = syntax.decimal;
  const rows: KeyDef[][] = [
    [{ l: 'AC', fn: 'ac', kind: 'ghost', tw: true }, { l: '( )', ins: '(', kind: 'op', tw: true }, { l: '%', ins: '%', kind: 'op' }, { l: '÷', ins: '÷', kind: 'op' }],
    [{ l: '7' }, { l: '8' }, { l: '9' }, { l: '×', ins: '×', kind: 'op' }],
    [{ l: '4' }, { l: '5' }, { l: '6' }, { l: '−', ins: '−', kind: 'op' }],
    [{ l: '1' }, { l: '2' }, { l: '3' }, { l: '+', ins: '+', kind: 'op' }],
    [{ l: '0' }, { l: dec, ins: dec }, { l: '/', ins: '/', kind: 'op' }, { l: '=', fn: 'eq', kind: 'primary' }],
  ];

  const press = (k: KeyDef) => {
    if (k.fn === 'ac') { setExpr(''); setCommitted(false); return; }
    if (k.fn === 'eq') {
      if (res.ok && shown) {
        if (!committed) setLastSum(expr);
        setExpr(shown.plain); setCommitted(true); setLanded((n) => n + 1); feel('land');
        // the answer, then its decimal in words when it is not a whole number. iOS has no live region that speaks it,
        // so it is announced here; Android speaks it through the polite live region below, and announcing it too would say it twice
        const whole = shown.exact.type === 'integer' || shown.exact.type === 'approx';
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(whole ? shown.plain : `${shown.plain}, ${decimalSpoken(shown.decimal, (k, v) => t(k, v ?? {}))}`);
      }
      return;
    }
    let ins = k.ins ?? k.l;
    if (ins === '(') {
      const open = (expr.match(/\(/g) ?? []).length - (expr.match(/\)/g) ?? []).length;
      ins = open > 0 && /[\d)%]$/.test(expr) ? ')' : '(';
    }
    // typing a digit after a result starts fresh; an operator continues from it
    if (committed && /\d/.test(ins)) setExpr(ins); else setExpr((e) => e + ins);
    setCommitted(false);
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <ModuleHeader moduleId="calculator" onExample={(ex) => { setExpr(ex.text); setCommitted(false); }} />
        <WhySheet card={why} onClose={() => setWhy(null)} onTry={(example) => { setExpr(example); setCommitted(false); }} />
      </View>
      <View style={{ padding: 20, flex: 1 }}>
        <Card fill={fill} style={{ padding: 16, minHeight: 190, justifyContent: 'space-between' }}>
          {/* decoration only: it goes away as soon as the sum or the answer needs the room */}
          {roomForArt ? (
            <View pointerEvents="none" style={{ position: 'absolute', start: 10, bottom: 8, opacity: 0.55 }}>
              <Art kind="calculator" size={62} />
            </View>
          ) : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <Text variant="digitsSmall" style={{ fontFamily: 'CourierPrime_400Regular' }} accessibilityLabel={expr}>{expr || '0'}</Text>
          </ScrollView>
          {working ? <WorkingLines steps={working} /> : null}
          {/* polite only once "=" has given an answer: while typing, the preview would be read on every key */}
          <View style={{ alignItems: 'flex-end' }} accessibilityLiveRegion={committed ? 'polite' : 'none'}>
            {shown ? (
              <>
                {/* starts at the leading digits; a number too long even at the smallest size scrolls, it is never clipped */}
                <Land on={landed} style={{ alignSelf: 'stretch', transformOrigin: 'right bottom' }}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ alignSelf: 'stretch' }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
                    <ExactView form={shown.exact} size={exactSize} />
                  </ScrollView>
                </Land>
                {shown.exact.type !== 'integer' && shown.exact.type !== 'approx' ? (
                  <DecimalView decimal={shown.decimal} />
                ) : null}
                {rough ? <Text variant="small" tone="soft">{t('assist.about', { n: rough })}</Text> : null}
              </>
            ) : expr ? (
              // calm view: an unfinished line is described, not marked wrong, and never in the error colour
              mode.calm
                ? <Text variant="small" tone="soft">{t('assist.unfinished')}</Text>
                : <Text variant="small" tone="danger">{t('calc.error.syntax')}</Text>
            ) : null}
          </View>
        </Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
          {/* an empty View keeps the fraction switch at the end when there is nothing to share yet */}
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 16 }}>
            {share ? <ShareLink card={share} hero={shown ? <ExactView form={shown.exact} size={shareSize} /> : undefined} /> : null}
            <StepsLink steps={steps} answer={committed ? expr : shown?.plain ?? ''} mode={mode} />
          </View>
          {/* a 44pt touch area: an on/off switch for fraction or mixed-number form. Its name is the text it shows, so the label matches what is seen */}
          <Press
            accessibilityRole="switch"
            accessibilityState={{ checked: mixed }}
            onPress={() => setMixed((m) => !m)}
            style={{ minHeight: geometry.hit, minWidth: geometry.hit, justifyContent: 'center', alignItems: 'flex-end' }}
          >
            <Text variant="small" tone="accent">
              {mixed ? '1 ½ → 3/2' : '3/2 → 1 ½'}
            </Text>
          </Press>
        </View>
        {mode.calm ? <Text variant="micro" tone="soft" style={{ textAlign: 'center' }}>{t('assist.why.hold')}</Text> : null}
        <View style={{ flex: 1, marginTop: mode.calm ? 2 : 8 }}>
          {rows.map((r, i) => (
            <View key={i} style={{ flex: 1, flexDirection: 'row' }}>
              {r.map((k) => {
                // calm view only adds to a key (a word, a long press); it never moves, removes or changes one
                const word = mode.calm && KEY_WORD[k.l] ? t(`assist.key.${KEY_WORD[k.l]}`) : undefined;
                const card = mode.calm ? whyCardFor(k.l) : null;
                return (
                  <Key
                    key={k.l}
                    label={k.l}
                    kind={k.kind}
                    digits={k.tw || /\d/.test(k.l)}
                    sub={word}
                    accessibilityLabel={word}
                    onLongPress={card ? () => setWhy({ symbol: k.l, why: card }) : undefined}
                    onPress={() => press(k)}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

export default withTool('calculator', Calculator);
