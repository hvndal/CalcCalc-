/**
 * Turning the share card into a picture and handing it to the system share sheet.
 *
 * This file is the web (and type-checking) version: a browser has no system share sheet that takes
 * a picture of a view, so it reports "not here" and the share sheet offers text instead.
 * The phone version is `capture.native.ts`; Metro picks that one on iOS and Android.
 */
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

/** What a `ref` on a `<View>` points at. */
export type ViewRef = ComponentRef<typeof View>;

/** Whether this platform can share the card as a picture. */
export const canSharePicture: boolean = false;

export type PictureResult = 'shared' | 'unavailable';

export async function sharePicture(_view: RefObject<ViewRef | null>, _fileName: string, _dialogTitle: string): Promise<PictureResult> {
  return 'unavailable';
}
