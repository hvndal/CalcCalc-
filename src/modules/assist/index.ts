/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Number help: dyscalculia-friendly aids shown beside numbers. They only add: they never move a key or change an
 * answer. The components do not read the settings (except the sheet's say button): the caller shows each one when its
 * aid is on (`useNumberHelp()` from src/features/useNumberHelp).
 *
 * The components are loaded when first drawn, not when this file is imported, so the plain functions here stay usable
 * without React Native's animation runtime (tests, the engine-side helpers).
 */
import { createElement, type ComponentProps } from 'react';
import type * as Lines from './NumberLineView';
import type * as Bands from './PlaceBands';
import type * as Words from './AnswerWords';
import type * as Rough from './RoughAnswer';
import type * as Buttons from './AidButtons';
import type * as Copy from './CopyCheckNote';
import type * as Sheet from './ThisNumberSheet';
export * from './placeValue';
export * from './ballpark';
export * from './ballparkText';
export * from './copyCheck';
export * from './speak';
export * from './why';

export * from './helpNumber';
export * from './numberWords';
export * from './thisNumber';
export * from './keyWords';
export * from './sayText';
export * from './voice';


/** The two ends written out and a dot where the value sits (`whereItSits(x).line`). Always left to right. */
export function NumberLineView(props: ComponentProps<typeof Lines.NumberLineView>) {
  return createElement((require('./NumberLineView') as typeof Lines).NumberLineView, props);
}

/**
 * The answer as named place-value groups, in place of the big number. Only render it when `placeBands(number, syntax)`
 * is not null; otherwise keep the ordinary answer.
 */
export function PlaceBands(props: ComponentProps<typeof Bands.PlaceBands>) {
  return createElement((require('./PlaceBands') as typeof Bands).PlaceBands, props);
}

/** The answer in words (English only). Renders nothing when it cannot be spelled. Aid: words. */
export function AnswerWords(props: ComponentProps<typeof Words.AnswerWords>) {
  return createElement((require('./AnswerWords') as typeof Words).AnswerWords, props);
}

/** "about 2,000" with a small number line. Renders nothing when neither helps. Aid: rough. */
export function RoughAnswer(props: ComponentProps<typeof Rough.RoughAnswer>) {
  return createElement((require('./RoughAnswer') as typeof Rough).RoughAnswer, props);
}

/** 44 pt speaker button. Renders nothing without a voice or when this language cannot read the line. Aid: say. */
export function SayButton(props: ComponentProps<typeof Buttons.SayButton>) {
  return createElement((require('./AidButtons') as typeof Buttons).SayButton, props);
}

/** 44 pt button that opens the "this number" sheet. Show it whenever number help is on. */
export function PictureButton(props: ComponentProps<typeof Buttons.PictureButton>) {
  return createElement((require('./AidButtons') as typeof Buttons).PictureButton, props);
}

/** For a control of your own: the action that reads this aloud, or null when it cannot be read. A hook. */
export const useSay: typeof Buttons.useSay = (text, number) => (require('./AidButtons') as typeof Buttons).useSay(text, number);

/** "earlier: 1,234. same?" from `copyCheck(...)`. It only asks. Aid: copy. */
export function CopyCheckNote(props: ComponentProps<typeof Copy.CopyCheckNote>) {
  return createElement((require('./CopyCheckNote') as typeof Copy).CopyCheckNote, props);
}

/** The "this number" sheet: picture, words, symbol, and say it. */
export function ThisNumberSheet(props: ComponentProps<typeof Sheet.ThisNumberSheet>) {
  return createElement((require('./ThisNumberSheet') as typeof Sheet).ThisNumberSheet, props);
}
