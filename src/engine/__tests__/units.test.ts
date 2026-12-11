import { Rat } from '../rat';
import { REGIONS, regionFor, convert, UNIT_IDS, unitDimension } from '../units';

const R = (s: string) => Rat.of(s);

describe('region profiles', () => {
  test('values match the contract', () => {
    expect(REGIONS.us.cupMl.eq(R('236.588'))).toBe(true);
    expect(REGIONS.us.tbspMl.eq(R('14.787'))).toBe(true);
    expect(REGIONS.us.tspMl.eq(R('4.929'))).toBe(true);
    expect(REGIONS.us.pintMl.eq(R('473.176'))).toBe(true);
    expect(REGIONS.uk.cupMl.toString()).toBe('250');
    expect(REGIONS.uk.pintMl.eq(R('568.261'))).toBe(true);
    expect(REGIONS.au.tbspMl.toString()).toBe('20');
    expect(REGIONS.au.pintMl.toString()).toBe('570');
    expect(REGIONS.jp.cupMl.toString()).toBe('200');
    for (const k of ['nz', 'ca', 'metric'] as const) {
      expect([REGIONS[k].cupMl, REGIONS[k].tbspMl, REGIONS[k].tspMl].map(String)).toEqual(['250', '15', '5']);
    }
  });
  test('regionFor', () => {
    expect(regionFor('en', 'US').id).toBe('us');
    expect(regionFor('en').id).toBe('us');
    expect(regionFor('en-GB').id).toBe('uk');
    expect(regionFor('en', 'gb').id).toBe('uk');
    expect(regionFor('en', 'NZ').id).toBe('nz');
    expect(regionFor('en', 'CA').id).toBe('ca');
    expect(regionFor('fr', 'CA').id).toBe('ca');
    expect(regionFor('fr', 'FR').id).toBe('metric');
    expect(regionFor('en', 'IN').id).toBe('metric');
    expect(regionFor('ja', 'JP').id).toBe('jp');
    expect(regionFor('pt', 'BR').id).toBe('metric');
  });
});

describe('convert', () => {
  test('length/mass/volume are exact', () => {
    expect(convert(R('1'), 'in', 'mm').toString()).toBe('127/5');
    expect(convert(R('1'), 'ft', 'mm').eq(R('304.8'))).toBe(true);
    expect(convert(R('1'), 'yd', 'mm').eq(R('914.4'))).toBe(true);
    expect(convert(R('1'), 'mi', 'm').eq(R('1609.344'))).toBe(true);
    expect(convert(R('1'), 'oz', 'g').eq(R('28.349523125'))).toBe(true);
    expect(convert(R('1'), 'lb', 'g').eq(R('453.59237'))).toBe(true);
    expect(convert(R('1'), 'floz', 'ml', REGIONS.us).eq(R('29.5735295625'))).toBe(true);
    expect(convert(R('1'), 'floz', 'ml', REGIONS.uk).eq(R('28.4130625'))).toBe(true);
    expect(convert(R('1'), 'pint', 'ml', REGIONS.uk).eq(R('568.261'))).toBe(true);
    expect(convert(R('1000'), 'g', 'kg').toString()).toBe('1');
  });
  test('cup depends on profile', () => {
    expect(convert(R('2'), 'cup', 'ml', REGIONS.us).eq(R('473.176'))).toBe(true);
    expect(convert(R('1'), 'cup', 'ml', REGIONS.metric).toString()).toBe('250');
    expect(convert(R('1'), 'tbsp', 'tsp', REGIONS.au).toString()).toBe('4');
    expect(convert(R('1'), 'cup', 'ml').eq(R('236.588'))).toBe(true); // default profile = US
  });
  test('temperature', () => {
    expect(convert(R('212'), 'f', 'c').toString()).toBe('100');
    expect(convert(R('0'), 'c', 'f').toString()).toBe('32');
    expect(convert(R('-40'), 'c', 'f').toString()).toBe('-40');
    expect(convert(R('100'), 'f', 'c').toString()).toBe('340/9');
    expect(convert(R('20'), 'c', 'c').toString()).toBe('20');
  });
  test('errors', () => {
    expect(() => convert(R('1'), 'cup', 'g')).toThrow(RangeError);
    expect(() => convert(R('1'), 'c', 'm')).toThrow(RangeError);
    expect(() => convert(R('1'), 'parsec', 'm')).toThrow(RangeError);
    expect(() => convert(R('1'), 'm', 'furlong')).toThrow(RangeError);
  });
  test('every UNIT_ID is known and zero/negative/huge values pass through', () => {
    for (const id of UNIT_IDS) expect(unitDimension(id)).not.toBeNull();
    expect(convert(Rat.ZERO, 'kg', 'lb').toString()).toBe('0');
    expect(convert(R('-1'), 'in', 'mm').toString()).toBe('-127/5');
    expect(convert(R('1000000000000000000000'), 'km', 'm').toString()).toBe('1000000000000000000000000');
  });
});
