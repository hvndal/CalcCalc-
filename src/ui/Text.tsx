import React from 'react';
import { Text as RNText, type TextProps } from 'react-native';
import { typeScale } from '../design/tokens';
import { useTheme } from './theme';
import { useScriptFonts } from '../i18n/fontPolicy';

type Variant = keyof typeof typeScale;
interface Props extends TextProps {
  variant?: Variant;
  tone?: 'ink' | 'soft' | 'accent' | 'danger' | 'onAccent';
  /** true for numerals that must stay fixed-width (calculator digits). */
  display?: boolean;
}

/** Headline variants use the pixel face; the font policy swaps in system fonts for scripts Pixelify lacks. */
export function Text({ variant = 'body', tone = 'ink', style, ...rest }: Props) {
  const { t, accentInk } = useTheme();
  const spec = typeScale[variant];
  const { headingFamily } = useScriptFonts();
  const isHeading = spec.family.startsWith('Pixelify');
  const color =
    tone === 'soft' ? t.inkSoft : tone === 'accent' ? accentInk : tone === 'danger' ? t.dangerInk : tone === 'onAccent' ? t.onAccent : t.ink;
  return (
    <RNText
      {...rest}
      style={[
        {
          color,
          fontSize: spec.size,
          lineHeight: spec.line,
          fontFamily: isHeading && headingFamily ? headingFamily.family : spec.family,
          fontWeight: isHeading && headingFamily ? headingFamily.weight : undefined,
        },
        style,
      ]}
    />
  );
}
