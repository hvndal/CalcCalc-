/** Where the "hold a number" menu goes: pure, so it can be tested. */
export interface Rect { x: number; y: number; width: number; height: number }

const GAP = 18;
const EDGE = 8;

/**
 * Under the held card, lined up with its leading edge. When there is not room below it moves up as far as it needs
 * (over the card if it must), and when the page is shorter than the menu the menu scrolls.
 */
export function placeMenu(held: Rect, page: { width: number; height: number }, menu: { width: number; height: number }, rtl: boolean) {
  const maxHeight = Math.max(0, page.height - EDGE * 2);
  const height = Math.min(menu.height, maxHeight);
  const lead = rtl ? held.x + held.width - menu.width : held.x;
  return {
    x: Math.max(EDGE, Math.min(lead, page.width - menu.width - EDGE)),
    y: Math.max(EDGE, Math.min(held.y + held.height + GAP, page.height - height - EDGE)),
    maxHeight,
  };
}
