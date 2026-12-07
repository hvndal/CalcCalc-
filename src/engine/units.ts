import { Rat } from './rat';

export type Dimension = 'volume' | 'mass' | 'length' | 'temperature';

export interface RegionProfile {
  id: string;
  cupMl: Rat;
  tbspMl: Rat;
  tspMl: Rat;
  pintMl: Rat;
  system: 'metric' | 'us' | 'imperial';
}

const profile = (id: string, cup: string, tbsp: string, tsp: string, pint: string, system: RegionProfile['system']): RegionProfile => ({
  id,
  cupMl: Rat.of(cup),
  tbspMl: Rat.of(tbsp),
  tspMl: Rat.of(tsp),
  pintMl: Rat.of(pint),
  system,
});

/** Regional kitchen measures in millilitres (exact decimals; the US cup is the 236.588 ml label value). */
export const REGIONS: Record<'us' | 'uk' | 'au' | 'nz' | 'ca' | 'metric' | 'jp', RegionProfile> = {
  us: profile('us', '236.588', '14.787', '4.929', '473.176', 'us'),
  uk: profile('uk', '250', '15', '5', '568.261', 'imperial'),
  au: profile('au', '250', '20', '5', '570', 'metric'),
  nz: profile('nz', '250', '15', '5', '568.261', 'metric'),
  ca: profile('ca', '250', '15', '5', '568.261', 'metric'),
  metric: profile('metric', '250', '15', '5', '500', 'metric'),
  jp: profile('jp', '200', '15', '5', '500', 'metric'),
};

/** Exact imperial pint (4.54609 L / 8). Used for imperial fluid ounces, quarts and gallons. */
export const IMPERIAL_PINT_ML = Rat.of('568.26125');
const US_FLOZ_ML = Rat.of('29.5735295625');

export function regionFor(language: string, region?: string): RegionProfile {
  const parts = language.replace('_', '-').split('-');
  const lang = parts[0].toLowerCase();
  const reg = (region ?? parts.slice(1).find((p) => /^[A-Za-z]{2}$/.test(p)) ?? '').toUpperCase();
  if (lang === 'ja') return REGIONS.jp;
  if (lang === 'en') {
    if (reg === '' || reg === 'US') return REGIONS.us;
    if (reg === 'GB' || reg === 'UK') return REGIONS.uk;
    if (reg === 'AU') return REGIONS.au;
    if (reg === 'NZ') return REGIONS.nz;
    if (reg === 'CA') return REGIONS.ca;
    return REGIONS.metric;
  }
  if (lang === 'fr' && reg === 'CA') return REGIONS.ca;
  return REGIONS.metric;
}

export const UNIT_IDS: readonly string[] = [
  'ml', 'l', 'dl', 'cl', 'tsp', 'tbsp', 'cup', 'floz', 'pint', 'quart', 'gallon',
  'g', 'kg', 'mg', 'oz', 'lb',
  'mm', 'cm', 'm', 'km', 'in', 'ft', 'yd', 'mi',
  'c', 'f',
];

interface UnitInfo { dim: Dimension; factor: Rat } // factor to the base unit: ml, g, mm (unused for temperature)

function unitInfo(id: string, p: RegionProfile): UnitInfo | null {
  const r = (s: string) => Rat.of(s);
  switch (id) {
    case 'ml': return { dim: 'volume', factor: Rat.ONE };
    case 'l': return { dim: 'volume', factor: r('1000') };
    case 'dl': return { dim: 'volume', factor: r('100') };
    case 'cl': return { dim: 'volume', factor: r('10') };
    case 'tsp': return { dim: 'volume', factor: p.tspMl };
    case 'tbsp': return { dim: 'volume', factor: p.tbspMl };
    case 'cup': return { dim: 'volume', factor: p.cupMl };
    case 'floz': return { dim: 'volume', factor: p.system === 'imperial' ? IMPERIAL_PINT_ML.div(r('20')) : US_FLOZ_ML };
    case 'pint': return { dim: 'volume', factor: p.pintMl };
    case 'quart': return { dim: 'volume', factor: p.pintMl.mul(r('2')) };
    case 'gallon': return { dim: 'volume', factor: p.pintMl.mul(r('8')) };
    case 'mg': return { dim: 'mass', factor: r('0.001') };
    case 'g': return { dim: 'mass', factor: Rat.ONE };
    case 'kg': return { dim: 'mass', factor: r('1000') };
    case 'oz': return { dim: 'mass', factor: r('28.349523125') };
    case 'lb': return { dim: 'mass', factor: r('453.59237') };
    case 'mm': return { dim: 'length', factor: Rat.ONE };
    case 'cm': return { dim: 'length', factor: r('10') };
    case 'm': return { dim: 'length', factor: r('1000') };
    case 'km': return { dim: 'length', factor: r('1000000') };
    case 'in': return { dim: 'length', factor: r('25.4') };
    case 'ft': return { dim: 'length', factor: r('304.8') };
    case 'yd': return { dim: 'length', factor: r('914.4') };
    case 'mi': return { dim: 'length', factor: r('1609344') };
    case 'c': case 'f': return { dim: 'temperature', factor: Rat.ONE };
    default: return null;
  }
}

export function unitDimension(id: string): Dimension | null {
  return unitInfo(id, REGIONS.us)?.dim ?? null;
}

const NINE_FIFTHS = Rat.of(9, 5);
const FIVE_NINTHS = Rat.of(5, 9);
const THIRTY_TWO = Rat.of(32);

export function convert(q: Rat, from: string, to: string, profileArg: RegionProfile = REGIONS.us): Rat {
  const a = unitInfo(from, profileArg);
  const b = unitInfo(to, profileArg);
  if (!a) throw new RangeError(`unknown unit: ${from}`);
  if (!b) throw new RangeError(`unknown unit: ${to}`);
  if (a.dim !== b.dim) throw new RangeError(`cannot convert ${a.dim} to ${b.dim}`);
  if (a.dim === 'temperature') {
    if (from === to) return q;
    return from === 'c' ? q.mul(NINE_FIFTHS).add(THIRTY_TWO) : q.sub(THIRTY_TWO).mul(FIVE_NINTHS);
  }
  return q.mul(a.factor).div(b.factor);
}
