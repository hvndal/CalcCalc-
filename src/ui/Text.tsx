import React, { createContext, useContext } from 'react';
import { Text as RNText, type TextProps } from 'react-native';
import { colorways, palette, typeScale } from '../design/tokens';
import { useTheme } from './theme';
import { useScriptFonts } from '../i18n/fontPolicy';

/** True inside a pastel-filled Card / Pill: text then uses the light-theme ink so it stays readable in Night. */
export const OnFill = createContext(false);

type Variant = keyof typeof typeScale;
interface Props extends TextProps {
  variant?: Variant;
  tone?: 'ink' | 'soft' | 'accent' | 'danger' | 'onAccent';
  /** true for numerals that must stay fixed-width (calculator digits). */
  display?: boolean;
}

/** Headline variants use the pixel face; the font policy swaps in system fonts for scripts Pixelify lacks. */
export function Text({ variant = 'body', tone = 'ink', style, ...rest }: Props) {
  const { t, accentInk, colorwayId } = useTheme();
  const spec = typeScale[variant];
  const { headingFamily, systemBody } = useScriptFonts();
  const onFill = useContext(OnFill);
  const isHeading = spec.family.startsWith('Pixelify');
  const color =
    onFill && tone === 'soft' ? palette.inkSoft : onFill && tone === 'ink' ? palette.ink : tone === 'soft' ? t.inkSoft : tone === 'accent' ? (onFill ? colorways[colorwayId].accentInk : accentInk) : tone === 'danger' ? t.dangerInk : tone === 'onAccent' ? t.onAccent : t.ink;
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[
        {
          color,
          fontSize: spec.size,
          lineHeight: spec.line,
          fontFamily: isHeading && headingFamily ? headingFamily.family : !isHeading && systemBody && (variant === 'body' || variant === 'bodyBold' || variant === 'small' || variant === 'micro') ? undefined : spec.family,
          fontWeight: isHeading && headingFamily ? headingFamily.weight : undefined,
        },
        style,
      ]}
    />
  );
}
