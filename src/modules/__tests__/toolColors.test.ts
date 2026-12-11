import { colorways, toolFills } from '../../design/tokens';
import { MODULES } from '../registry';

describe('tool colours', () => {
  it('every module has a colour entry, and nothing else does', () => {
    expect(Object.keys(toolFills).sort()).toEqual(MODULES.map((m) => m.id).sort());
  });

  it('only the calculator follows the colourway', () => {
    const followers = Object.entries(toolFills).filter(([, f]) => f === null).map(([id]) => id);
    expect(followers).toEqual(['calculator']);
  });

  it.each(Object.values(colorways).map((c) => [c.id, c.fill] as const))(
    'in the %s colourway every tool, planned ones included, has a colour of its own',
    (_id, brandFill) => {
      const all = MODULES.map((m) => (toolFills[m.id] ?? brandFill).toUpperCase());
      expect(new Set(all).size).toBe(all.length);
    },
  );
});
