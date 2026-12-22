import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { appendSymbol, eraseSymbol, parseFormula, prettify } from '../../engine';
import { findLaw, kmap, minimize, minimizeProduct, simplifySteps, toNand, toNor } from '../../engine/boolmin';
import { palette } from '../../design/tokens';
import { Field, Pill, Row, Text, useTheme } from '../../ui';
import { Lines } from '../lab/kit';

const MONO = { fontFamily: 'CourierPrime_400Regular' } as const;
const KEYS = ['p', 'q', 'r', 's', '¬', '∧', '∨', '→', '↔', '(', ')'] as const;
const TINTS = [palette.blueFill, palette.mint, palette.cream, palette.blueFill, palette.mint, palette.cream];

/** A formula field with a row of symbol pills under it. */
export function FormulaInput({ label, value, onChange, locked }: { label: string; value: string; onChange: (s: string) => void; locked?: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={{ marginBottom: 4 }}>
      <Field label={label} value={value} onChangeText={(x) => onChange(prettify(x))} digits editable={!locked} invalid={!!value.trim() && !parseFormula(value).ok} />
      {locked ? null : (
        <Row style={{ marginBottom: 8, direction: 'ltr' }}>
          {KEYS.map((k) => <Pill key={k} label={k} onPress={() => onChange(appendSymbol(value, k))} />)}
          <Pill label="⌫" onPress={() => onChange(eraseSymbol(value))} accessibilityLabel={t('logic.erase')} />
        </Row>
      )}
    </View>
  );
}

function Row2({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ marginBottom: 6 }}>
      <Text variant="small" tone="soft">{label}</Text>
      <Text variant="body" style={MONO} selectable>{value}</Text>
    </View>
  );
}

/** Karnaugh map: Gray-coded axes, 1s and 0s, each chosen group tinted. */
function KMap({ f }: { f: Parameters<typeof kmap>[0] }) {
  const { t: th } = useTheme();
  const m = kmap(f);
  if (!m) return null;
  const inGroup = (r: number, c: number) => m.groups.findIndex((g) => g.cells.some(([gr, gc]) => gr === r && gc === c));
  const cell = { width: 44, height: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: th.border } as const;
  return (
    <View style={{ marginTop: 8, alignSelf: 'flex-start', direction: 'ltr' }} accessible accessibilityLabel={m.groups.map((g) => g.text).join(', ')}>
      <View style={{ flexDirection: 'row' }}>
        <View style={cell}><Text variant="micro" tone="soft">{m.rowLetters.join('')}\{m.colLetters.join('')}</Text></View>
        {m.colLabels.map((l) => <View key={l} style={cell}><Text variant="micro" tone="soft" style={MONO}>{l}</Text></View>)}
      </View>
      {m.rowLabels.map((rl, r) => (
        <View key={rl} style={{ flexDirection: 'row' }}>
          <View style={cell}><Text variant="micro" tone="soft" style={MONO}>{rl}</Text></View>
          {m.cells[r].map((on, c) => {
            const g = inGroup(r, c);
            return (
              <View key={c} style={[cell, g >= 0 ? { backgroundColor: TINTS[g % TINTS.length] } : null]}>
                <Text variant="bodyBold" style={MONO}>{on ? '1' : '0'}</Text>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function SimplifyTab({ initial, locked }: { initial: string; locked?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState(initial);
  const [other, setOther] = useState('¬(p ∧ q)');
  const [form, setForm] = useState<'sop' | 'pos'>('sop');
  const parsed = parseFormula(text);
  const parsedOther = parseFormula(other);
  const f = parsed.ok ? parsed.formula : null;
  let min: ReturnType<typeof minimize> | null = null;
  let pos: ReturnType<typeof minimizeProduct> | null = null;
  let laws: ReturnType<typeof simplifySteps> | null = null;
  let nand: ReturnType<typeof toNand> | null = null;
  let nor: ReturnType<typeof toNor> | null = null;
  let tooMany = false;
  if (f) {
    try {
      min = minimize(f); pos = minimizeProduct(f); laws = simplifySteps(f); nand = toNand(f); nor = toNor(f);
    } catch { tooMany = true; }
  }
  const same = f && parsedOther.ok ? findLaw(f, parsedOther.formula) : null;
  return (
    <>
      <FormulaInput label={t('logic.formula')} value={text} onChange={setText} locked={locked} />
      {tooMany ? <Text variant="small" tone="soft">{t('logic.tooMany')}</Text> : null}
      {min && pos ? (
        <>
          <Row style={{ marginBottom: 8 }}>
            <Pill label={t('logic.s.sop')} selected={form === 'sop'} onPress={() => setForm('sop')} />
            <Pill label={t('logic.s.pos')} selected={form === 'pos'} onPress={() => setForm('pos')} />
          </Row>
          <Row2 label={t(form === 'sop' ? 'logic.s.sopLong' : 'logic.s.posLong')} value={form === 'sop' ? min.text : pos.text} />
          <Row2 label={t('logic.s.minterms')} value={`Σm(${min.minterms.join(', ')})`} />
          <Row2 label={t('logic.s.primes')} value={min.primeImplicants.map((p) => `${p.text} [${p.pattern}]`).join('   ')} />
          <KMap f={f!} />
          {nand && nor ? (
            <>
              <View style={{ height: 8 }} /><Row2 label="NAND" value={`${nand.gateCount} · ${nand.lines.join('; ')}`} />
              <Row2 label="NOR" value={`${nor.gateCount} · ${nor.lines.join('; ')}`} />
            </>
          ) : null}
          <Lines title={t('logic.s.byLaws')} lines={laws ? laws.steps.map((s) => `${t(`logic.s.law.${s.law}`, { defaultValue: s.law })}: ${s.from} → ${s.to}`) : []} />
        </>
      ) : null}
      {locked ? null : (
        <View style={{ marginTop: 12 }}>
          <FormulaInput label={t('logic.s.compare')} value={other} onChange={setOther} />
          {same ? (
            <Text variant="body" style={MONO}>
              {same.equivalent ? `${t('logic.s.equivalent')} · ${same.law}` : t('logic.s.notEquivalent', { env: Object.entries(same.counterexample.env).map(([k, v]) => `${k}=${v ? 'T' : 'F'}`).join(' ') })}
            </Text>
          ) : null}
        </View>
      )}
    </>
  );
}
