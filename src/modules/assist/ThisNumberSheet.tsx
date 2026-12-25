import React, { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatValue } from '../../engine/format';
import type { NumberSyntax } from '../../engine/numberSyntax';
import { toApprox, type Value } from '../../engine/value';
import { useNumberHelp } from '../../features/useNumberHelp';
import { geometry, palette, toolFills } from '../../design/tokens';
import { Card } from '../../ui/Card';
import { RepeatingNumber } from '../../ui/DecimalView';
import { ExactView } from '../../ui/Fraction';
import { Icon } from '../../ui/Icon';
import { Press } from '../../ui/Press';
import { Sheet } from '../../ui/Sheet';
import { OnFill, Text } from '../../ui/Text';
import { useTheme } from '../../ui/theme';
import { useSay } from './AidButtons';
import { ballparkText } from './ballparkText';
import { helpNumber, type HelpNumber } from './helpNumber';
import { NumberLineView, writeEnd } from './NumberLineView';
import { numberWords, wordGroups } from './numberWords';
import { placeCounters, placeSum, whereItSits, writeWhole, type Place } from './thisNumber';
import { stopSaying } from './voice';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** The exact value behind the answer on screen. */
  value: Value;
  /** Which form the big number shows, so the sheet shows the same one. */
  view: 'exact' | 'decimal';
  mixed?: boolean;
  syntax: NumberSyntax;
  /** The sum that made the answer, as the display writes it (grouped and spaced), without "=": "1,243 + 1,194". */
  sum?: string;
}

type Tab = 'picture' | 'words' | 'symbol';

const DIG = { fontFamily: 'CourierPrime_700Bold' } as const;
const COUNTER_FILL: Record<Place, string> = { thousands: palette.cream, hundreds: palette.mint, tens: palette.rose, ones: palette.blueFill };

/**
 * "this number": the same number three ways. Picture (counters that each carry their value, a number line, which end
 * it is nearer), words (where the language can be spelled) and symbol (written, as a sum of its places, and the sum it
 * came from). One button says it.
 */
export function ThisNumberSheet({ visible, onClose, value, view, mixed, syntax, sum }: Props) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('picture');
  const close = () => { stopSaying(); setTab('picture'); onClose(); };
  useEffect(() => stopSaying, []);
  return (
    <Sheet visible={visible} onClose={close} title={t('assist.thisNumber.title')}>
      {visible ? <Body value={value} view={view} mixed={mixed} syntax={syntax} sum={sum} tab={tab} setTab={setTab} /> : null}
    </Sheet>
  );
}

function Body({ value, view, mixed, syntax, sum, tab, setTab }: Omit<Props, 'visible' | 'onClose'> & { tab: Tab; setTab: (t: Tab) => void }) {
  const { t, i18n } = useTranslation();
  const { t: th, accentInk } = useTheme();
  const aids = useNumberHelp();
  const shown = formatValue(value, syntax, { mixed });
  const number = helpNumber(shown, view, syntax);
  const decimalText = `${shown.decimal.lead}${shown.decimal.repeat}${shown.decimal.ellipsis ? '…' : ''}`;
  // grouped as the big number is
  const written = view !== 'exact' ? decimalText : shown.exact.type === 'integer' ? shown.exact.text : shown.plain;
  // the voice is told when the digits are not the whole value, so it says "repeating" or "about"
  const say = useSay(written, number, view === 'decimal' || shown.exact.type === 'approx' ? shown.decimal : null, shown.plain);
  // a repeating decimal keeps its bar wherever it is written: without it "0.6" would claim to be the whole of 2/3
  const repeating = view === 'decimal' && !!shown.decimal.repeat;
  const words = number ? numberWords(number, i18n.language) : null;
  const tabs: Tab[] = words ? ['picture', 'words', 'symbol'] : ['picture', 'symbol'];
  const current = tabs.includes(tab) ? tab : 'picture';
  return (
    <View style={{ rowGap: 14, paddingTop: 4, paddingEnd: 3 }}>
      <View style={{ alignItems: 'center' }}>
        {view === 'exact'
          ? <ExactView form={shown.exact} size={written.length > 12 ? 26 : 40} />
          : repeating ? <RepeatingNumber decimal={shown.decimal} size={written.length > 12 ? 26 : 40} />
            : <Text variant="digits" style={[DIG, written.length > 12 && { fontSize: 26, lineHeight: 32 }]}>{written}</Text>}
      </View>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderWidth: geometry.border, borderColor: th.border }}>
        {tabs.map((id, i) => (
          <Press
            key={id}
            kind="select"
            onPress={() => setTab(id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: current === id }}
            style={{ flex: 1, minHeight: geometry.hit, alignItems: 'center', justifyContent: 'center', borderStartWidth: i ? geometry.border : 0, borderColor: th.border, backgroundColor: current === id ? toolFills.school! : th.surface }}
          >
            <OnFill.Provider value={current === id}>
              <Text variant="small" style={DIG}>{t(`assist.thisNumber.${id}`)}</Text>
            </OnFill.Provider>
          </Press>
        ))}
      </View>
      {current === 'picture' ? <Picture number={number} value={value} syntax={syntax} /> : null}
      {current === 'words' && number && words ? <Words number={number} words={words} syntax={syntax} /> : null}
      {current === 'symbol' ? (
        <Panel>
          <Part label={t('assist.thisNumber.written')}>
            {view === 'exact' ? <View style={{ alignItems: 'flex-start' }}><ExactView form={shown.exact} size={28} /></View>
              : repeating ? <View style={{ alignItems: 'flex-start' }}><RepeatingNumber decimal={shown.decimal} size={28} /></View>
                : <Text variant="digits" style={[DIG, { fontSize: 28, lineHeight: 34 }]}>{written}</Text>}
          </Part>
          {placeSum(number, syntax) ? (
            <Part label={t('assist.thisNumber.inParts')}><Sum>{placeSum(number, syntax)!}</Sum></Part>
          ) : null}
          {sum && sum.trim() && sum.trim() !== written && sum.trim() !== shown.plain ? (
            <Part label={t('assist.thisNumber.from')}>
              {repeating ? (
                <View {...({ dir: 'ltr' } as object)} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 10, direction: 'ltr' }}>
                  <Sum>{`${sum.trim()} =`}</Sum>
                  <RepeatingNumber decimal={shown.decimal} size={18} />
                </View>
              ) : <Sum>{`${sum.trim()} ${view === 'decimal' && (shown.decimal.ellipsis || shown.decimal.approx) ? '≈' : '='} ${written}`}</Sum>}
            </Part>
          ) : null}
        </Panel>
      ) : null}
      {aids.say && say ? (
        <Press sink onPress={say} accessibilityRole="button" accessibilityLabel={t('assist.sayIt')}>
          <Card fill={accentInk} shadow={geometry.shadow.key} style={{ minHeight: 52, flexDirection: 'row', columnGap: 10, alignItems: 'center', justifyContent: 'center' }}>
            <OnFill.Provider value={false}>
              <Icon name="speaker" color={th.onAccent} />
              <Text variant="bodyBold" style={{ color: th.onAccent }}>{t('assist.sayIt')}</Text>
            </OnFill.Provider>
          </Card>
        </Press>
      ) : null}
    </View>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  const { t: th } = useTheme();
  return <View style={{ borderWidth: geometry.border, borderColor: th.border, padding: 14, rowGap: 12 }}>{children}</View>;
}

function Part({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ rowGap: 4 }}>
      <Text variant="micro" tone="soft" style={DIG}>{label}</Text>
      {children}
    </View>
  );
}

/** A line of maths, always left to right. */
function Sum({ children }: { children: string }) {
  return <Text variant="digitsSmall" {...({ dir: 'ltr' } as object)} style={[DIG, { fontSize: 18, lineHeight: 26, writingDirection: 'ltr', textAlign: 'left' }]}>{children}</Text>;
}

function Picture({ number, value, syntax }: { number: HelpNumber | null; value: Value; syntax: NumberSyntax }) {
  const { t } = useTranslation();
  const { t: th } = useTheme();
  // the column of place names grows with large text, so a word is never broken in two
  const { fontScale } = useWindowDimensions();
  const labelW = Math.round(108 * Math.min(Math.max(fontScale, 1), 1.4));
  const rows = placeCounters(number);
  const sits = whereItSits(toApprox(value));
  const rough = ballparkText(value, syntax);
  return (
    <>
      {rows ? (
        <View style={{ borderWidth: geometry.border, borderColor: th.border, paddingHorizontal: 12, paddingVertical: 4 }}>
          {number?.negative ? <Text variant="small" style={[DIG, { paddingTop: 6 }]}>{t('assist.thisNumber.below')}</Text> : null}
          {rows.map((r, i) => (
            <View key={r.place} accessible accessibilityLabel={t(`assist.thisNumber.${r.place}`, { count: r.count })} style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8, minHeight: 44, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderColor: th.dotInactive }}>
              <Text variant="bodyBold" maxFontSizeMultiplier={1.4} style={{ width: labelW }}>{t(`assist.thisNumber.${r.place}`, { count: r.count })}</Text>
              <View {...({ dir: 'ltr' } as object)} style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 4, direction: 'ltr' }}>
                {Array.from({ length: r.count }, (_, k) => (
                  <View key={k} style={{ minWidth: 26, height: 26, paddingHorizontal: r.unit >= 1000 ? 5 : 1, borderRadius: geometry.radius.pill, borderWidth: geometry.border, borderColor: palette.ink, backgroundColor: COUNTER_FILL[r.place], alignItems: 'center', justifyContent: 'center' }}>
                    <OnFill.Provider value>
                      <Text variant="micro" maxFontSizeMultiplier={1} style={DIG}>{writeWhole(String(r.unit), syntax)}</Text>
                    </OnFill.Provider>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {sits ? (
        <View style={{ rowGap: 6 }}>
          <Text variant="micro" tone="soft" style={DIG}>{t('assist.thisNumber.sits')}</Text>
          <NumberLineView line={sits.line} syntax={syntax} grow style={{ paddingHorizontal: 20 }} />
          <Text variant="small" style={{ textAlign: 'center' }}>{t(`assist.thisNumber.${sits.nearer}`, { end: writeEnd(sits.end, syntax) })}</Text>
          {rough ? <Text variant="small" style={{ textAlign: 'center' }}>{t('assist.thisNumber.about', { n: rough })}</Text> : null}
        </View>
      ) : null}
    </>
  );
}

function Words({ number, words, syntax }: { number: HelpNumber; words: string; syntax: NumberSyntax }) {
  const { i18n } = useTranslation();
  const { t: th } = useTheme();
  const groups = wordGroups(number, i18n.language);
  return (
    <Panel>
      {groups && groups.length > 1 ? (
        <View style={{ rowGap: 12, borderBottomWidth: 1, borderColor: th.dotInactive, paddingBottom: 12 }}>
          {groups.map((g) => (
            <View key={g.value} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 }}>
              <Text variant="bodyBold" style={{ flexShrink: 1 }}>{g.words}</Text>
              <Text variant="digitsSmall">{writeWhole(g.value, syntax)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text variant="bodyBold" style={{ textAlign: 'center' }}>{words}</Text>
    </Panel>
  );
}
