import React from 'react';
import { useTranslation } from 'react-i18next';
import type { DecimalForm } from '../../engine/format';
import { resolveNumberSyntax } from '../../engine/numberSyntax';
import { IconButton } from '../../ui/Icon';
import type { HelpNumber } from './helpNumber';
import { sayText, type SayInput } from './sayText';
import { canSpeak, sayAloud } from './voice';

/**
 * What the voice would read for this input in the app's language, and the action that reads it. null when there is
 * no voice here, or the line cannot be read in this language: hide the button then.
 */
export function useSay(text: string, number?: HelpNumber | null, decimal?: DecimalForm | null, exact?: string): (() => void) | null {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const input: SayInput = { text, number, decimal, exact };
  const lookup = (key: string) => {
    const own = i18n.getResource(lang, 'translation', key) ?? (lang.startsWith('en') ? i18n.getResource('en', 'translation', key) : undefined);
    return typeof own === 'string' ? own : undefined;
  };
  const sentence = canSpeak() ? sayText(input, lang, resolveNumberSyntax(lang), lookup) : null;
  return sentence ? () => sayAloud(sentence, lang) : null;
}

/** The 44 pt speaker button: reads the number (or the line) aloud. Renders nothing when it could not. */
export function SayButton({ text, number, decimal, exact }: { text: string; number?: HelpNumber | null; decimal?: DecimalForm | null; exact?: string }) {
  const { t } = useTranslation();
  const say = useSay(text, number, decimal, exact);
  return say ? <IconButton icon="speaker" label={t('assist.sayIt')} onPress={say} testID="help-say" /> : null;
}

/** The 44 pt number-line button: opens the "this number" sheet. */
export function PictureButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return <IconButton icon="numberline" label={t('assist.seeIt')} onPress={onPress} testID="help-picture" />;
}
