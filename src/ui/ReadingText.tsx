import React from 'react';
import { View } from 'react-native';
import { typeScale } from '../design/tokens';
import { useSettings } from '../state/settings';
import { isBodyVariant, plainText, roomyPlan, splitParagraphs, tintFor, widenWords } from './readingPlan';
import { Text } from './Text';
import { useTheme } from './theme';

type TextProps = React.ComponentProps<typeof Text>;
interface Props extends TextProps {
  /** These characters are numbers or a working: never respace them. */
  digits?: boolean;
}

/** The two reading-support settings that change how text is drawn, read once. */
export function useReadingSupport() {
  const roomy = useSettings((s) => s.roomyText);
  const tint = useSettings((s) => s.paperTint);
  const { themeId } = useTheme();
  return { roomy, tint: tintFor(tint, themeId) };
}

/**
 * Text that follows the reading-support settings (Settings, "reading support"):
 *  - roomy text: line height 1.5, letter spacing 0.12 em, a wider gap between words, and 2 em between paragraphs
 *    (WCAG 2.2 criterion 1.4.12). Only running text is respaced, and never text that holds a digit (see roomyPlan).
 *  - paper tint: a faint pastel block behind the text. None in the Night theme.
 * With both off it is exactly <Text>. It does not change the font: a reading font is not bundled (see the TODO below).
 *
 * TODO(reading font): offer a plain sans-serif body face once an open-licence font has been chosen and its licence
 * confirmed. None is bundled today and no claim is made that any one font helps.
 */
export function ReadingText({ digits, children, style, variant = 'body', ...rest }: Props) {
  const { roomy, tint } = useReadingSupport();
  const spec = typeScale[variant];
  const body = isBodyVariant(variant);
  const text = plainText(children);
  const plan = roomyPlan({ roomy: roomy && body, size: spec.size, line: spec.line, text, digits });

  const base = { variant, ...rest } as TextProps;
  const spacing = plan.paragraphGap > 0 ? { lineHeight: plan.lineHeight, letterSpacing: plan.letterSpacing } : null;

  let content: React.ReactNode;
  if (spacing && text !== null) {
    const paras = splitParagraphs(text);
    const show = (s: string) => (plan.wordGap ? widenWords(s) : s);
    content = paras.length > 1 ? (
      <View>
        {paras.map((p, i) => (
          <Text key={i} {...base} style={[style, spacing, i < paras.length - 1 ? { marginBottom: plan.paragraphGap } : null]}>{show(p)}</Text>
        ))}
      </View>
    ) : (
      <Text {...base} style={[style, spacing]}>{show(text)}</Text>
    );
  } else {
    content = <Text {...base} style={spacing ? [style, spacing] : style}>{children}</Text>;
  }

  if (!tint) return <>{content}</>;
  return <View style={{ backgroundColor: tint, paddingHorizontal: 8, paddingVertical: 6 }}>{content}</View>;
}
