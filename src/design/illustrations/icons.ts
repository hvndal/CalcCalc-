/**
 * The v3 interface icons: 24 x 24, 2 px stroke, square caps, drawn in one colour.
 * `{c}` is the colour, filled in by `iconSvg` so the same drawing works on paper, on a fill and in the Night theme.
 * Pure strings (no React) so scripts can use them too.
 */
const BODIES = {
  'back': '<path d="M20 12H5M11 6l-6 6 6 6" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'search': '<circle cx="10.5" cy="10.5" r="6.5" stroke="{c}" stroke-width="2"/><path d="M15.5 15.5L20.5 20.5" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'settings': '<path d="M4 7h9M19 7h1M4 17h1M11 17h9" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" /><rect x="14" y="5" width="4" height="4" stroke="{c}" stroke-width="2"/><rect x="6" y="15" width="4" height="4" stroke="{c}" stroke-width="2"/>',
  'help': '<path d="M8.5 9.5a3.5 3.5 0 1 1 5.2 3c-1.1.7-1.7 1.3-1.7 2.5" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" /><rect x="11" y="18" width="2" height="2" fill="{c}"/>',
  'history': '<circle cx="12" cy="12" r="8.5" stroke="{c}" stroke-width="2"/><path d="M12 7.5V12l3.5 2" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'close': '<path d="M6 6l12 12M18 6L6 18" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'chev-down': '<path d="M6 9.5l6 6 6-6" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'chev-right': '<path d="M9.5 6l6 6-6 6" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'share': '<path d="M12 15V4.5M7.5 8.5L12 4l4.5 4.5M5 13v7h14v-7" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'copy': '<rect x="8" y="8" width="11" height="12" stroke="{c}" stroke-width="2"/><path d="M5 15V4h10" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'check': '<path d="M5 12.5l4.5 4.5L19 7" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'lock': '<rect x="5" y="11" width="14" height="9" stroke="{c}" stroke-width="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'backspace': '<path d="M9 5h11v14H9l-6-7z" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" /><path d="M12.5 9.5l5 5M17.5 9.5l-5 5" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'more': '<rect x="4" y="10.5" width="3" height="3" fill="{c}"/><rect x="10.5" y="10.5" width="3" height="3" fill="{c}"/><rect x="17" y="10.5" width="3" height="3" fill="{c}"/>',
  'steps': '<path d="M9 6h11M9 12h11M9 18h11" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" /><rect x="4" y="5" width="2" height="2" fill="{c}"/><rect x="4" y="11" width="2" height="2" fill="{c}"/><rect x="4" y="17" width="2" height="2" fill="{c}"/>',
  'minus': '<path d="M5 12h14" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'plus': '<path d="M12 5v14M5 12h14" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'speaker': '<path d="M4 9h4l5-4v14l-5-4H4z" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" /><path d="M16.5 9.5v5M20 7v10" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" />',
  'numberline': '<path d="M3 15h18M4 12v6M20 12v6M12 13.5v3" stroke="{c}" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" /><rect x="7" y="7" width="4" height="4" fill="{c}"/>',
} as const;

export type IconName = keyof typeof BODIES;

export function iconSvg(name: IconName, color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">${BODIES[name].replaceAll('{c}', color)}</svg>`;
}
