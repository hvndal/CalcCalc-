import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useMode } from '../../features/mode';
import { Field, Pill, Row, Text } from '../../ui';
import { clockTyped, dateInvalid, readClock, readDate, type DateFields, type TimeFields } from './model';

/**
 * A date as three number fields (month, day, year): every one opens the number keyboard, so nothing has to be typed with
 * a dash. The month comes first and is a number, so no order of day and month is assumed; the year takes four digits.
 */
export function DateInput({ label, value, onChange, today }: { label: string; value: DateFields; onChange: (v: DateFields) => void; today?: DateFields }) {
  const { t } = useTranslation();
  const { calm } = useMode();
  const bad = dateInvalid(value);
  const ok = readDate(value) !== null;
  return (
    <View style={{ marginBottom: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Text variant="bodyBold" accessibilityRole="header">{label}</Text>
        {today ? <Pill label={t('dates.today')} selected={ok && value.m === today.m && value.d === today.d && value.y === today.y} onPress={() => onChange(today)} accessibilityLabel={`${label}: ${t('dates.today')}`} /> : null}
      </View>
      <View style={{ flexDirection: 'row', columnGap: 10, marginTop: 6 }}>
        <Field flex={1} label={t('dates.month')} value={value.m} onChangeText={(m) => onChange({ ...value, m })} keyboardType="number-pad" maxLength={2} digits invalid={bad && !/^\d{1,2}$/.test(value.m.trim())} />
        <Field flex={1} label={t('dates.day')} value={value.d} onChangeText={(d) => onChange({ ...value, d })} keyboardType="number-pad" maxLength={2} digits invalid={bad && !/^\d{1,2}$/.test(value.d.trim())} />
        <Field flex={1.4} label={t('dates.year')} value={value.y} onChangeText={(y) => onChange({ ...value, y })} keyboardType="number-pad" maxLength={4} digits invalid={bad && !/^\d{4}$/.test(value.y.trim())} />
      </View>
      {bad ? (
        <Text variant="small" tone={calm ? 'soft' : 'danger'} accessibilityLiveRegion="polite" style={{ marginTop: -4, marginBottom: 8 }}>{t(calm ? 'dates.badDateCalm' : 'dates.badDate', { label })}</Text>
      ) : null}
    </View>
  );
}

/** A time of day as hour and minute fields, with am and pm as pills on a 12-hour clock. */
export function TimeInput({ label, value, onChange, h24 }: { label: string; value: TimeFields; onChange: (v: TimeFields) => void; h24: boolean }) {
  const { t } = useTranslation();
  const { calm } = useMode();
  const typed = clockTyped(value);
  const bad = typed && readClock(value, h24) === null;
  return (
    <View style={{ marginBottom: 4 }}>
      <Text variant="bodyBold" accessibilityRole="header">{label}</Text>
      <View style={{ flexDirection: 'row', columnGap: 10, marginTop: 6, alignItems: 'flex-start' }}>
        <Field flex={1} label={t('dates.hour')} value={value.h} onChangeText={(h) => onChange({ ...value, h })} keyboardType="number-pad" maxLength={2} digits invalid={bad && !/^\d{1,2}$/.test(value.h.trim())} />
        <Field flex={1} label={t('dates.minute')} value={value.m} onChangeText={(m) => onChange({ ...value, m })} keyboardType="number-pad" maxLength={2} digits invalid={bad && !/^\d{1,2}$/.test(value.m.trim() || '0')} />
      </View>
      {h24 ? null : (
        <Row style={{ marginTop: -4, marginBottom: 8 }}>
          <Pill label={t('dates.am')} selected={!value.pm} onPress={() => onChange({ ...value, pm: false })} />
          <Pill label={t('dates.pm')} selected={value.pm} onPress={() => onChange({ ...value, pm: true })} />
        </Row>
      )}
      {bad ? (
        <Text variant="small" tone={calm ? 'soft' : 'danger'} accessibilityLiveRegion="polite" style={{ marginBottom: 8 }}>{t(calm ? 'dates.badTimeCalm' : 'dates.badTime', { label, example: h24 ? '22:30' : '10:30' })}</Text>
      ) : null}
    </View>
  );
}
