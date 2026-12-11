/** Phone version of `capture.ts`: snapshot the card view to a PNG file, then open the share sheet with it. */
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';

/** What a `ref` on a `<View>` points at. */
export type ViewRef = ComponentRef<typeof View>;

export const canSharePicture: boolean = true;

export type PictureResult = 'shared' | 'unavailable';

export async function sharePicture(view: RefObject<ViewRef | null>, fileName: string, dialogTitle: string): Promise<PictureResult> {
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  // a temp file, not the photo library: nothing is saved unless the person chooses "save image" themselves
  const path = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile', fileName });
  await Sharing.shareAsync(fileUri(path), { mimeType: 'image/png', UTI: 'public.png', dialogTitle });
  return 'shared';
}

/** iOS hands back a bare path ("/var/…/x.png"), Android a file:// address; the share sheet is given an address either way. */
export function fileUri(path: string): string {
  return path.startsWith('/') ? `file://${path}` : path;
}
