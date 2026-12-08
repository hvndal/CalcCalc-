import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { calculate } from '../src/engine/parse';
import { formatValue } from '../src/engine/format';
import { resolveNumberSyntax } from '../src/engine/numberSyntax';
import { useSettings } from '../src/state/settings';
import { i18n } from '../src/i18n';
import { shotStr } from '../src/shot/params';
import { ModuleHeader } from '../src/modules/switcher/ModuleHeader';
import { Art, Card, DecimalView, Key, ShareLink, Text, useTheme, withTool } from '../src/ui';
import type { ShareCard } from '../src/features/share';
import { ExactView } from '../src/ui/Fraction';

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

  const res = useMemo(() => calculate(expr, { syntax }), [expr, syntax]);
  const shown = res.ok ? formatValue(res.value, syntax, { mixed }) : null;

  // the share card shows what the display shows: the sum as typed, the exact answer, its decimal
  const share: ShareCard | null = shown && expr.trim() ? {
    tool: 'calculator',
    title: t('tools.calculator.name'),
    lines: [
      ...(committed ? [] : [{ value: expr }]),
      { label: committed ? undefined : t('calc.answer'), value: shown.plain, big: true },
    ],
  } : null;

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
      if (res.ok && shown) { setExpr(shown.plain); setCommitted(true); }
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
      </View>
      <View style={{ padding: 20, flex: 1 }}>
        <Card fill={fill} style={{ padding: 16, minHeight: 190, justifyContent: 'space-between' }}>
          <View pointerEvents="none" style={{ position: 'absolute', left: 10, bottom: 8, opacity: 0.55 }}>
            <Art kind="calculator" size={62} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }}>
            <Text variant="digitsSmall" style={{ fontFamily: 'CourierPrime_400Regular' }} accessibilityLabel={expr}>{expr || '0'}</Text>
          </ScrollView>
          <View style={{ alignItems: 'flex-end' }}>
            {shown ? (
              <>
                <ExactView form={shown.exact} />
                {shown.exact.type !== 'integer' && shown.exact.type !== 'approx' ? (
                  <DecimalView decimal={shown.decimal} />
                ) : null}
              </>
            ) : expr ? (
              <Text variant="small" tone="danger">{t('calc.error.syntax')}</Text>
            ) : null}
          </View>
        </Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
          {/* an empty View keeps the fraction switch at the end when there is nothing to share yet */}
          {share ? <ShareLink card={share} hero={shown ? <ExactView form={shown.exact} size={34} /> : undefined} /> : <View />}
          <Text variant="small" tone="accent" accessibilityRole="button" onPress={() => setMixed((m) => !m)}>
            {mixed ? '1 ½ → 3/2' : '3/2 → 1 ½'}
          </Text>
        </View>
        <View style={{ flex: 1, marginTop: 8 }}>
          {rows.map((r, i) => (
            <View key={i} style={{ flex: 1, flexDirection: 'row' }}>
              {r.map((k) => (
                <Key key={k.l} label={k.l} kind={k.kind} digits={k.tw || /\d/.test(k.l)} onPress={() => press(k)} />
              ))}
            </View>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

export default withTool('calculator', Calculator);
