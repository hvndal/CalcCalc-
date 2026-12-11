import { MODULES } from '../../../modules/registry';
import { PURPOSES } from '../../../features/profile';
import { ART_KINDS, tileArt } from '../tiles';

describe('tile art', () => {
  it('every module and every purpose has its own drawing', () => {
    for (const m of MODULES) expect(ART_KINDS).toContain(m.id);
    for (const p of PURPOSES) expect(ART_KINDS).toContain(p);
  });
  it('each drawing is a self-contained svg with no text, scripts or outside links', () => {
    for (const k of ART_KINDS) {
      const s = tileArt(k);
      expect(s.startsWith('<svg ')).toBe(true);
      expect(s.endsWith('</svg>')).toBe(true);
      expect(s).not.toMatch(/<text|<script|href=|url\(|NaN|undefined/);
    }
  });
  it('falls back to the calculator for an unknown kind', () => {
    expect(tileArt('nope')).toBe(tileArt('calculator'));
  });
});
