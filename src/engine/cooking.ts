import type { NumberSyntax } from './numberSyntax';
import { Rat, gcd } from './rat';
import { REGIONS, convert, unitDimension } from './units';
import type { RegionProfile } from './units';

// ---------------------------------------------------------------------------
// Quantity reading (shared with length.ts)
// ---------------------------------------------------------------------------

const UNICODE_FRACTIONS: Record<string, [number, number]> = {
  '½': [1, 2], '⅓': [1, 3], '⅔': [2, 3], '¼': [1, 4], '¾': [3, 4], '⅛': [1, 8], '⅜': [3, 8], '⅝': [5, 8], '⅞': [7, 8],
  '⅕': [1, 5], '⅖': [2, 5], '⅗': [3, 5], '⅘': [4, 5], '⅙': [1, 6], '⅚': [5, 6],
};

export interface QuantityRead { value: Rat; end: number }

const isDigit = (c: string | undefined) => c !== undefined && c >= '0' && c <= '9';
const digitsEnd = (s: string, i: number) => { while (isDigit(s[i])) i++; return i; };

/** `a/b` (also with U+2044) or a single unicode fraction at position i. */
function readSimpleFraction(s: string, i: number): QuantityRead | null {
  const u = UNICODE_FRACTIONS[s[i]];
  if (u) return { value: Rat.of(u[0], u[1]), end: i + 1 };
  const a = digitsEnd(s, i);
  if (a === i || (s[a] !== '/' && s[a] !== '⁄')) return null;
  const b = digitsEnd(s, a + 1);
  if (b === a + 1) return null;
  const den = BigInt(s.slice(a + 1, b));
  if (den === 0n) return null;
  return { value: Rat.of(BigInt(s.slice(i, a)), den), end: b };
}

/**
 * Reads one quantity: decimal ("1.5" / "1,5" per `dec`), fraction ("3/4", "¾"), mixed ("1 1/2", "1-1/2", "1½").
 * Returns null when no number starts at `i`.
 */
export function readQuantity(s: string, i: number, dec = '.'): QuantityRead | null {
  if (UNICODE_FRACTIONS[s[i]]) return readSimpleFraction(s, i);
  let j = digitsEnd(s, i);
  const hasInt = j > i;
  let hasDec = false;
  if (s[j] === dec && digitsEnd(s, j + 1) > j + 1) { j = digitsEnd(s, j + 1); hasDec = true; } else if (!hasInt) return null;
  let text = s.slice(i, j).replace(dec, '.');
  if (text.startsWith('.')) text = '0' + text;
  const value = Rat.of(text);
  if (hasDec) return { value, end: j };
  const plain = readSimpleFraction(s, i); // starts at a digit, so this can only be a plain a/b
  if (plain) return plain;
  const uf = UNICODE_FRACTIONS[s[j]];
  if (uf) return { value: value.add(Rat.of(uf[0], uf[1])), end: j + 1 }; // "1½"
  let m = j;
  if (s[m] === '-') m++;
  else { while (s[m] === ' ') m++; if (m === j) return { value, end: j }; }
  const f2 = readSimpleFraction(s, m);
  if (f2) return { value: value.add(f2.value), end: f2.end };
  return { value, end: j };
}

// ---------------------------------------------------------------------------
// Ingredient lines
// ---------------------------------------------------------------------------

export interface IngredientLine { raw: string; qty: Rat | null; qtyMax: Rat | null; unit: string | null; name: string }

/**
 * Unit aliases per canonical unit id, accent-folded and lowercase.
 * English words and abbreviations are reviewed. Entries marked UNREVIEWED (de, fr, es, pt, it, nl, sv words)
 * are best-effort translations that have not been checked by a native speaker.
 */
const UNIT_ALIASES: Record<string, string[]> = {
  ml: ['ml', 'mls', 'milliliter', 'milliliters', 'millilitre', 'millilitres'],
  l: ['l', 'liter', 'liters', 'litre', 'litres', 'litro', 'litros'], // litro(s): UNREVIEWED
  dl: ['dl', 'deciliter', 'deciliters', 'decilitre', 'decilitres'],
  cl: ['cl', 'centiliter', 'centiliters', 'centilitre', 'centilitres'],
  tsp: [
    'tsp', 'tsps', 'teaspoon', 'teaspoons',
    // UNREVIEWED: de/nl TL, es cdta, fr c. a c., it cucchiaino, pt colher de cha, sv tsk, nl theelepel
    'tl', 'cdta', 'cdita', 'cucharadita', 'cucharaditas', 'c. a c.', 'c.a.c.', 'cuillere a cafe', 'cuilleres a cafe',
    'cucchiaino', 'cucchiaini', 'colher de cha', 'colheres de cha', 'tsk', 'theelepel', 'theelepels',
  ],
  tbsp: [
    'tbsp', 'tbsps', 'tbs', 'tbl', 'tablespoon', 'tablespoons',
    // UNREVIEWED: de/nl EL, es cda, fr c. a s., it cucchiaio, pt colher de sopa, sv msk, nl eetlepel
    'el', 'cda', 'cucharada', 'cucharadas', 'c. a s.', 'c.a.s.', 'cuillere a soupe', 'cuilleres a soupe',
    'cucchiaio', 'cucchiai', 'colher de sopa', 'colheres de sopa', 'msk', 'eetlepel', 'eetlepels',
  ],
  cup: [
    'cup', 'cups', 'c',
    // UNREVIEWED: fr tasse, es taza, it tazza, pt xicara, nl kopje
    'tasse', 'tasses', 'taza', 'tazas', 'tazza', 'tazze', 'xicara', 'xicaras', 'kopje', 'kopjes',
  ],
  floz: ['fl oz', 'fl. oz', 'fl.oz', 'floz', 'fluid ounce', 'fluid ounces'],
  pint: ['pint', 'pints', 'pt'],
  quart: ['quart', 'quarts', 'qt'],
  gallon: ['gallon', 'gallons', 'gal'],
  g: ['g', 'gr', 'gram', 'grams', 'gramme', 'grammes', 'gramm', 'gramos', 'gramas', 'grammi'], // non-English forms: UNREVIEWED
  kg: ['kg', 'kilogram', 'kilograms', 'kilogramme', 'kilogrammes', 'kilo', 'kilos'],
  mg: ['mg', 'milligram', 'milligrams'],
  oz: ['oz', 'ounce', 'ounces'],
  lb: ['lb', 'lbs', 'pound', 'pounds', 'libra', 'libras'], // libra(s): UNREVIEWED
  cm: ['cm', 'centimeter', 'centimeters', 'centimetre', 'centimetres'],
  mm: ['mm', 'millimeter', 'millimeters', 'millimetre', 'millimetres'],
  in: ['inch', 'inches'],
  pinch: ['pinch', 'pinches', 'prise', 'pizca', 'pizzico', 'pincee'], // non-English forms: UNREVIEWED
  dash: ['dash', 'dashes'],
};

interface AliasEntry { alias: string; id: string }
const ALIAS_LIST: AliasEntry[] = Object.entries(UNIT_ALIASES)
  .flatMap(([id, list]) => list.map((alias) => ({ alias, id })))
  .sort((a, b) => b.alias.length - a.alias.length);

/** Folds accents and lowercases, one UTF-16 unit per unit so indices line up with the original string. */
function foldChar(c: string): string {
  const f = c.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return (f.length === 1 ? f : c).toLowerCase();
}
const fold = (s: string) => Array.from(s, foldChar).join('');

const isLetter = (c: string | undefined) => c !== undefined && /\p{L}/u.test(c);

function matchUnit(rest: string): { id: string; len: number } | null {
  // Case matters for the two classic US abbreviations: "T" = tablespoon, "t" = teaspoon.
  const caseMatch = /^([Tt])(?=[\s.]|$)/.exec(rest);
  if (caseMatch) return { id: caseMatch[1] === 'T' ? 'tbsp' : 'tsp', len: 1 };
  const folded = fold(rest);
  for (const { alias, id } of ALIAS_LIST) {
    if (folded.startsWith(alias) && !isLetter(folded[alias.length])) return { id, len: alias.length };
  }
  return null;
}

const RANGE_SEP = /^\s*(?:-|–|—|−|to|bis)\s*/i;

export function parseIngredientLine(line: string, syntax?: NumberSyntax): IngredientLine {
  const dec = syntax?.decimal ?? '.';
  let s = line;
  if (syntax?.digits) {
    const map = new Map(syntax.digits.map((g, i) => [g, String(i)] as const));
    s = Array.from(s, (ch) => map.get(ch) ?? ch).join('');
  }
  s = s.replace(/\s+/g, ' ').trim().replace(/^[-•*]\s+/, '');

  let qty: Rat | null = null;
  let qtyMax: Rat | null = null;
  let pos = 0;
  const first = readQuantity(s, 0, dec);
  if (first) {
    qty = first.value;
    pos = first.end;
    const sep = RANGE_SEP.exec(s.slice(pos));
    if (sep) {
      const second = readQuantity(s, pos + sep[0].length, dec);
      if (second && second.value.gte(qty)) { qtyMax = second.value; pos = second.end; }
    }
  }

  let rest = s.slice(pos).replace(/^\s+/, '');
  let article = false;
  if (!first) {
    const a = /^(?:an?|some)\s+/i.exec(rest);
    if (a) { article = true; rest = rest.slice(a[0].length); }
  }

  let unit: string | null = null;
  const m = matchUnit(rest);
  if (m && (first || article || m.id === 'pinch' || m.id === 'dash')) {
    unit = m.id;
    rest = rest.slice(m.len);
  }
  if (unit !== null || article) {
    rest = rest.replace(/^[.\s]+/, '').replace(/^(?:of|de|di|van|von)\s+/i, '').replace(/^d['’]\s*/i, '');
  }
  return { raw: line, qty, qtyMax, unit, name: rest.trim() };
}

export function scaleLine(l: IngredientLine, factor: Rat): IngredientLine {
  return { ...l, qty: l.qty ? l.qty.mul(factor) : null, qtyMax: l.qtyMax ? l.qtyMax.mul(factor) : null };
}

// ---------------------------------------------------------------------------
// Kitchen fractions
// ---------------------------------------------------------------------------

export interface KitchenFraction { whole: bigint; num: bigint; den: bigint; exact: boolean; value: Rat; error: Rat }

/**
 * Nearest whole + fraction using only the allowed denominators (default 2, 3, 4, 8; also 0 and 1 are reachable).
 * Ties between equally near candidates prefer the smaller (reduced) denominator. `error` = value - q.
 * Negative input: the sign is carried by `whole` (or by `num` when whole is 0); `value`/`error` are signed.
 */
export function toKitchenFraction(q: Rat, opts: { dens?: readonly number[] } = {}): KitchenFraction {
  const dens = opts.dens ?? [2, 3, 4, 8];
  const neg = q.sign() < 0;
  const a = q.abs();
  const whole = a.floor();
  const frac = a.sub(Rat.of(whole));
  let best: { k: bigint; d: bigint; err: Rat } | null = null;
  const consider = (k: bigint, d: bigint) => {
    const g = gcd(k, d);
    const rk = k / g, rd = d / g;
    const err = Rat.of(rk, rd).sub(frac).abs();
    if (!best || err.lt(best.err) || (err.eq(best.err) && rd < best.d)) best = { k: rk, d: rd, err };
  };
  consider(0n, 1n);
  consider(1n, 1n);
  for (const dn of dens) {
    if (!Number.isInteger(dn) || dn < 1) throw new RangeError('denominators must be positive integers');
    const d = BigInt(dn);
    const k = frac.mul(Rat.of(d)).floor();
    consider(k, d);
    consider(k + 1n, d);
  }
  const b = best as unknown as { k: bigint; d: bigint };
  let w = whole, num = b.k, den = b.d;
  if (num === den) { w += 1n; num = 0n; den = 1n; }
  const magnitude = Rat.of(w).add(Rat.of(num, den));
  const value = neg ? magnitude.neg() : magnitude;
  if (neg) { if (w !== 0n) w = -w; else num = -num; }
  return { whole: w, num, den, exact: value.eq(q), value, error: value.sub(q) };
}

// ---------------------------------------------------------------------------
// Densities
// ---------------------------------------------------------------------------

type DensityRow = [key: string, gPerCup: number, aliases: string[]];

/*
 * Grams per US cup (236.588 ml). These are TYPICAL values: real weights vary by brand, humidity, how the cup
 * is filled (spooned vs scooped, packed vs loose) and sifting. Sources differ by a few percent; treat results
 * as kitchen estimates, not laboratory data.
 */
const DENSITY_ROWS: DensityRow[] = [
  ['all-purpose flour', 120, ['flour', 'plain flour', 'ap flour', 'all purpose flour', 'white flour', 'wheat flour']],
  ['bread flour', 127, ['strong flour', 'strong white flour']],
  ['cake flour', 114, ['cake and pastry flour']],
  ['whole wheat flour', 120, ['wholemeal flour', 'whole meal flour', 'whole-wheat flour', 'wholewheat flour']],
  ['rye flour', 102, []],
  ['almond flour', 96, ['almond meal', 'ground almonds']],
  ['coconut flour', 112, []],
  ['cornstarch', 128, ['corn starch', 'cornflour', 'corn flour']],
  ['cornmeal', 157, ['polenta', 'maize meal']],
  ['semolina', 167, []],
  ['granulated sugar', 200, ['sugar', 'white sugar', 'caster sugar', 'castor sugar', 'superfine sugar', 'cane sugar']],
  ['brown sugar', 213, ['packed brown sugar', 'light brown sugar', 'dark brown sugar', 'muscovado sugar']],
  ['powdered sugar', 120, ['icing sugar', 'confectioners sugar', "confectioners' sugar", 'confectioner sugar', 'powdered icing sugar']],
  ['butter', 227, ['unsalted butter', 'salted butter']],
  ['margarine', 227, []],
  ['shortening', 190, ['vegetable shortening', 'crisco']],
  ['lard', 205, []],
  ['honey', 340, []],
  ['maple syrup', 322, []],
  ['molasses', 340, ['treacle', 'blackstrap molasses']],
  ['corn syrup', 328, ['light corn syrup', 'golden syrup']],
  ['milk', 245, ['whole milk', 'skim milk', 'skimmed milk', 'semi-skimmed milk', 'low fat milk', '2% milk']],
  ['heavy cream', 238, ['cream', 'double cream', 'whipping cream', 'heavy whipping cream', 'single cream']],
  ['buttermilk', 245, []],
  ['yogurt', 245, ['yoghurt', 'plain yogurt', 'greek yogurt', 'plain yoghurt']],
  ['sour cream', 230, ['soured cream']],
  ['cream cheese', 232, []],
  ['water', 237, []],
  ['vegetable oil', 218, ['oil', 'cooking oil', 'canola oil', 'sunflower oil', 'rapeseed oil', 'corn oil']],
  ['olive oil', 216, ['extra virgin olive oil']],
  ['coconut oil', 218, []],
  ['rice', 185, ['white rice', 'uncooked rice', 'long grain rice', 'basmati rice', 'jasmine rice', 'raw rice']],
  ['rolled oats', 90, ['oats', 'old fashioned oats', 'porridge oats', 'old-fashioned oats']],
  ['cocoa powder', 85, ['cocoa', 'unsweetened cocoa', 'cacao powder', 'unsweetened cocoa powder']],
  ['table salt', 288, ['salt', 'fine salt', 'fine sea salt']],
  ['kosher salt', 240, ['coarse salt', 'coarse sea salt']], // Morton-style; Diamond Crystal is ~135 g/cup
  ['baking powder', 220, []],
  ['baking soda', 220, ['bicarbonate of soda', 'bicarb', 'bicarb soda']],
  ['active dry yeast', 144, ['yeast', 'instant yeast', 'dry yeast']],
  ['peanut butter', 258, []],
  ['chocolate chips', 170, ['chocolate chunks', 'choc chips', 'semisweet chocolate chips']],
  ['raisins', 145, ['raisin', 'sultanas', 'sultana']],
  ['almonds', 143, ['almond', 'whole almonds']],
  ['sliced almonds', 92, ['flaked almonds', 'slivered almonds']],
  ['walnuts', 117, ['walnut', 'chopped walnuts']],
  ['pecans', 109, ['pecan', 'chopped pecans']],
  ['shredded coconut', 80, ['desiccated coconut', 'coconut flakes', 'grated coconut']],
  ['breadcrumbs', 108, ['bread crumbs', 'dry breadcrumbs', 'dried breadcrumbs']],
  ['panko', 60, ['panko breadcrumbs', 'panko bread crumbs']],
  ['parmesan', 100, ['grated parmesan', 'parmigiano', 'parmigiano reggiano', 'parmesan cheese']],
  ['cheddar', 113, ['shredded cheddar', 'grated cheddar', 'cheddar cheese', 'shredded cheese', 'grated cheese']],
  ['couscous', 173, []],
  ['quinoa', 170, []],
  ['lentils', 192, ['lentil', 'dried lentils', 'red lentils', 'green lentils', 'brown lentils']],
  ['pearl barley', 200, ['barley']],
  ['dried chickpeas', 200, ['chickpeas', 'chickpea', 'garbanzo beans', 'dried garbanzo beans']],
  ['sesame seeds', 144, ['sesame seed', 'sesame']],
  ['flaxseed', 150, ['flax seeds', 'flax seed', 'linseed', 'flaxseeds']],
  ['tomato paste', 262, ['tomato puree', 'tomato purée']],
  ['ketchup', 240, ['catsup', 'tomato ketchup']],
  ['mayonnaise', 220, ['mayo']],
  ['applesauce', 245, ['apple sauce', 'unsweetened applesauce']],
  ['pumpkin puree', 245, ['canned pumpkin', 'pumpkin', 'pumpkin purée']],
  ['vinegar', 239, ['white vinegar', 'cider vinegar', 'apple cider vinegar']],
  ['lemon juice', 244, []],
  ['orange juice', 248, []],
  ['soy sauce', 273, ['soya sauce']],
];

export const DENSITIES: Record<string, { gPerCup: Rat; aliases: string[] }> = Object.fromEntries(
  DENSITY_ROWS.map(([key, g, aliases]) => [key, { gPerCup: Rat.of(g), aliases }]),
);

const normName = (s: string) => fold(s).replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();

const ALIAS_TO_KEY: Map<string, string> = (() => {
  const m = new Map<string, string>();
  for (const [key, { aliases }] of Object.entries(DENSITIES)) {
    m.set(normName(key), key);
    for (const a of aliases) m.set(normName(a), key);
  }
  return m;
})();
const ALIASES_LONGEST_FIRST = [...ALIAS_TO_KEY.keys()].sort((a, b) => b.length - a.length);

/**
 * Phrases with no density row of their own. Each contains another food's alias ("ice cream" ends in "cream", which is
 * heavy cream; "cream of tartar" starts with it), so the name resolves to null rather than to the wrong food.
 */
const NO_DENSITY_PHRASES = ['ice cream', 'cream of tartar'];

/**
 * Finds the density key for a free-text ingredient name ("Unsalted Butter", "2% milk", "chopped walnuts").
 * The ingredient is the clause before any comma, semicolon or bracket ("sesame oil, divided"), so that clause is tried
 * first. For each candidate, in order: the name or a plural variant is an alias; no NO_DENSITY_PHRASES; the head noun
 * (the longest alias that ends the name: "sesame oil" is oil, "almond milk" is milk, "dark brown sugar" is brown sugar).
 * Only then the longest alias that appears as a whole word anywhere in the whole name ("flour sifted", "pecan halves").
 */
export function findDensityKey(ingredient: string): string | null {
  const n = normName(ingredient);
  if (!n) return null;
  const head = n.split(/[,;(]/)[0].trim();
  const candidates = head && head !== n ? [head, n] : [n];
  const variantsOf = (x: string) => [x, x.replace(/ies$/, 'y'), x.replace(/es$/, ''), x.replace(/s$/, '')];
  for (const c of candidates) {
    for (const v of variantsOf(c)) {
      const hit = ALIAS_TO_KEY.get(v);
      if (hit) return hit;
    }
  }
  for (const c of candidates) {
    for (const v of variantsOf(c)) {
      if (NO_DENSITY_PHRASES.some((p) => ` ${v} `.includes(` ${p} `))) return null;
    }
  }
  for (const c of candidates) {
    for (const v of variantsOf(c)) {
      const padded = ` ${v} `;
      for (const a of ALIASES_LONGEST_FIRST) if (padded.endsWith(` ${a} `)) return ALIAS_TO_KEY.get(a)!;
    }
  }
  const padded = ` ${n} `;
  for (const a of ALIASES_LONGEST_FIRST) if (padded.includes(` ${a} `)) return ALIAS_TO_KEY.get(a)!;
  return null;
}

/** Volume <-> mass via density (g per US cup); same-dimension units convert directly. null for unknown ingredients. */
export function convertIngredient(q: Rat, from: string, to: string, ingredient: string, profile: RegionProfile = REGIONS.us): Rat | null {
  const key = findDensityKey(ingredient);
  if (!key) return null;
  const df = unitDimension(from);
  const dt = unitDimension(to);
  if (!df || !dt) throw new RangeError('unknown unit');
  if (df === dt) return convert(q, from, to, profile);
  const gPerMl = DENSITIES[key].gPerCup.div(REGIONS.us.cupMl);
  if (df === 'volume' && dt === 'mass') return convert(convert(q, from, 'ml', profile).mul(gPerMl), 'g', to, profile);
  if (df === 'mass' && dt === 'volume') return convert(convert(q, from, 'g', profile).div(gPerMl), 'ml', to, profile);
  throw new RangeError(`cannot convert ${df} to ${dt}`);
}
