import {
  cardinality, cartesianProduct, cartesianProductSize, compareElems, evalSets, formatSet, formatSetExpr, functionProperties, identityLaw,
  inclusionExclusion, MAX_SET_EXPR_LENGTH, parseSetExpr, parseSetExprResult, parseSetLiteral, powerSetSize, prettifySetExpr, relationProperties,
  sameRegions, setsOf, sortElems, structurallyEqual, subsetsOf, vennRegions, type Elem, type Pair, type SetExpr,
} from '../sets';

const E = (text: string): SetExpr => {
  const e = parseSetExpr(text);
  if (!e) throw new Error(`cannot read "${text}"`);
  return e;
};
const S = (...xs: Elem[]): Set<Elem> => new Set(xs);
const set = (name: string): SetExpr => ({ k: 'set', name });

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const randomExpr = (rng: () => number, names: readonly string[], depth: number): SetExpr => {
  const r = rng();
  if (depth === 0 || r < 0.15) {
    const c = rng();
    if (c < 0.06) return { k: 'universe' };
    if (c < 0.12) return { k: 'empty' };
    return set(names[Math.floor(rng() * names.length)]);
  }
  if (r < 0.3) return { k: 'comp', a: randomExpr(rng, names, depth - 1) };
  const k = (['union', 'inter', 'diff', 'sym', 'union', 'inter'] as const)[Math.floor(rng() * 6)];
  return { k, a: randomExpr(rng, names, depth - 1), b: randomExpr(rng, names, depth - 1) };
};

describe('reading set expressions', () => {
  it('reads every spelling of an operator as the same thing', () => {
    expect(E('A ∪ B')).toEqual(E('A | B'));
    expect(E('A ∪ B')).toEqual(E('A ∨ B'));
    expect(E('A ∩ B')).toEqual(E('A & B'));
    expect(E('A ∩ B')).toEqual(E('A ∧ B'));
    expect(E('A − B')).toEqual(E('A \\ B'));
    expect(E('A − B')).toEqual(E('A - B'));
    expect(E('A Δ B')).toEqual(E('A ^ B'));
    expect(E('A Δ B')).toEqual(E('A △ B'));
    expect(E("A'")).toEqual(E('A′'));
    expect(E("A'")).toEqual(E('Aᶜ'));
    expect(E("A'")).toEqual(E('A’'));
  });
  it('reads U, ∅ and {}', () => {
    expect(E('U')).toEqual({ k: 'universe' });
    expect(E('∅')).toEqual({ k: 'empty' });
    expect(E('{}')).toEqual({ k: 'empty' });
    expect(E('A ∪ { }')).toEqual(E('A ∪ ∅'));
  });
  it('binds complement, then ∩, then ∪ − Δ left to right', () => {
    expect(E('A ∪ B ∩ C')).toEqual(E('A ∪ (B ∩ C)'));
    expect(E('A ∩ B ∪ C')).toEqual(E('(A ∩ B) ∪ C'));
    expect(E('A − B ∪ C')).toEqual(E('(A − B) ∪ C'));
    expect(E('A ∪ B − C')).toEqual(E('(A ∪ B) − C'));
    expect(E('A − B − C')).toEqual(E('(A − B) − C'));
    expect(E('A Δ B ∪ C')).toEqual(E('(A Δ B) ∪ C'));
    expect(E("A' ∩ B")).toEqual(E("(A') ∩ B"));
    expect(E("A ∩ B'")).toEqual(E("A ∩ (B')"));
    expect(E("(A ∩ B)'")).toEqual({ k: 'comp', a: { k: 'inter', a: set('A'), b: set('B') } });
    expect(E("A''")).toEqual({ k: 'comp', a: { k: 'comp', a: set('A') } });
  });
  it('says where reading stopped', () => {
    expect(parseSetExprResult('')).toEqual({ ok: false, code: 'empty', pos: 0 });
    expect(parseSetExprResult('  ')).toEqual({ ok: false, code: 'empty', pos: 0 });
    expect(parseSetExprResult('A ∪')).toEqual({ ok: false, code: 'syntax', pos: 3 });
    expect(parseSetExprResult('(A ∪ B')).toEqual({ ok: false, code: 'syntax', pos: 6 });
    expect(parseSetExprResult('A B')).toEqual({ ok: false, code: 'syntax', pos: 2 });
    expect(parseSetExprResult('A ∪ ∪ B')).toEqual({ ok: false, code: 'syntax', pos: 4 });
    expect(parseSetExprResult('a ∪ B')).toEqual({ ok: false, code: 'syntax', pos: 0 });
    expect(parseSetExprResult('G')).toEqual({ ok: false, code: 'syntax', pos: 0 });
    expect(parseSetExprResult('A ∪ {1}')).toEqual({ ok: false, code: 'syntax', pos: 5 });
    expect(parseSetExprResult("'A")).toEqual({ ok: false, code: 'syntax', pos: 0 });
    expect(parseSetExpr('A ∪')).toBeNull();
  });
  it('refuses a very long line', () => {
    expect(parseSetExprResult('A'.padEnd(MAX_SET_EXPR_LENGTH + 1, ' '))).toEqual({ ok: false, code: 'too-long', pos: MAX_SET_EXPR_LENGTH });
  });
  it('knows the sets A to F', () => {
    expect(parseSetExpr('A ∪ B ∪ C ∪ D ∪ E ∪ F')).not.toBeNull();
    expect(setsOf(E("(F ∩ A') ∪ C ∪ A"))).toEqual(['A', 'C', 'F']);
    expect(setsOf(E('U ∪ ∅'))).toEqual([]);
  });
});

describe('writing set expressions', () => {
  it('uses the fewest brackets that keep the meaning', () => {
    expect(formatSetExpr(E('A ∪ (B ∩ C)'))).toBe('A ∪ B ∩ C');
    expect(formatSetExpr(E('(A ∩ B) ∪ C'))).toBe('A ∩ B ∪ C');
    expect(formatSetExpr(E('A − (B ∪ C)'))).toBe('A − (B ∪ C)');
    expect(formatSetExpr(E('(A − B) ∪ C'))).toBe('A − B ∪ C');
    expect(formatSetExpr(E('A ∪ (B ∪ C)'))).toBe('A ∪ (B ∪ C)');
    expect(formatSetExpr(E('A ∩ (B ∩ C)'))).toBe('A ∩ (B ∩ C)');
    expect(formatSetExpr(E("(A ∪ B)'"))).toBe("(A ∪ B)'");
    expect(formatSetExpr(E("A'' ∩ U"))).toBe("A'' ∩ U");
    expect(formatSetExpr(E('A | B & C ^ ∅'))).toBe('A ∪ B ∩ C Δ ∅');
  });
  it('reads back what it wrote (random expressions)', () => {
    const rng = seeded(7);
    for (let i = 0; i < 200; i += 1) {
      const e = randomExpr(rng, ['A', 'B', 'C', 'D'], 4);
      const text = formatSetExpr(e);
      expect(parseSetExpr(text)).toEqual(e);
      expect(structurallyEqual(E(text), e)).toBe(true);
    }
  });
  it('prettify turns keyboard spellings into symbols', () => {
    expect(prettifySetExpr("A | B' & C")).toBe("A ∪ B' ∩ C");
    expect(prettifySetExpr('A \\ B ^ C')).toBe('A − B Δ C');
    expect(prettifySetExpr('A ∨ B ∧ C′')).toBe("A ∪ B ∩ C'");
    expect(prettifySetExpr('A ∪ B')).toBe('A ∪ B');
  });
});

describe('computing on real sets', () => {
  const env = { A: S(1, 2, 3, 4), B: S(3, 4, 5), C: S(4, 6) };
  const U = S(1, 2, 3, 4, 5, 6, 7);
  const run = (text: string) => formatSet(evalSets(E(text), env, U));
  it('union, intersection, difference, symmetric difference', () => {
    expect(run('A ∪ B')).toBe('{1, 2, 3, 4, 5}');
    expect(run('A ∩ B')).toBe('{3, 4}');
    expect(run('A − B')).toBe('{1, 2}');
    expect(run('B − A')).toBe('{5}');
    expect(run('A Δ B')).toBe('{1, 2, 5}');
  });
  it('complement is taken inside the universe', () => {
    expect(run("A'")).toBe('{5, 6, 7}');
    expect(run("(A ∪ B)'")).toBe('{6, 7}');
    expect(run("A''")).toBe('{1, 2, 3, 4}');
    expect(run('U')).toBe('{1, 2, 3, 4, 5, 6, 7}');
    expect(run('∅')).toBe('∅');
    expect(run("U'")).toBe('∅');
  });
  it('follows the precedence', () => {
    expect(run('A ∪ B ∩ C')).toBe('{1, 2, 3, 4}');
    expect(run('A − B ∪ C')).toBe('{1, 2, 4, 6}');
    expect(run('A − (B ∪ C)')).toBe('{1, 2}');
  });
  it('treats a missing set as empty and ignores elements outside the universe', () => {
    expect(run('D ∪ A')).toBe('{1, 2, 3, 4}');
    expect(formatSet(evalSets(E("A'"), { A: S(1, 99) }, S(1, 2)))).toBe('{2}');
    expect(formatSet(evalSets(E('A'), { A: S(1, 99) }, S(1, 2)))).toBe('{1}');
  });
  it('keeps 1 and "1" apart', () => {
    const r = evalSets(E('A ∩ B'), { A: S(1, '1'), B: S('1') }, S(1, '1'));
    expect([...r]).toEqual(['1']);
  });
  it('(A ∪ B)′ = A′ ∩ B′ on every pair of subsets of a small universe', () => {
    const universe = S(1, 2, 3);
    const subsets = subsetsOf(universe) as Elem[][];
    for (const a of subsets) {
      for (const b of subsets) {
        const sets = { A: new Set(a), B: new Set(b) };
        expect(formatSet(evalSets(E("(A ∪ B)'"), sets, universe))).toBe(formatSet(evalSets(E("A' ∩ B'"), sets, universe)));
      }
    }
  });
});

describe('set literals', () => {
  it('reads numbers and text', () => {
    expect(parseSetLiteral('{1, 2, 3}')).toEqual(S(1, 2, 3));
    expect(parseSetLiteral('{a, b}')).toEqual(S('a', 'b'));
    expect(parseSetLiteral('{1.5, -2, x y}')).toEqual(S(1.5, -2, 'x y'));
    expect(parseSetLiteral('{1,2,2,1}')).toEqual(S(1, 2));
    expect(parseSetLiteral(" { 1 , '1' } ")).toEqual(S(1, '1'));
    expect(parseSetLiteral('{"a,b"}')).toEqual(S('a,b'));
  });
  it('reads the empty set', () => {
    expect(parseSetLiteral('{}')).toEqual(S());
    expect(parseSetLiteral('{ }')).toEqual(S());
    expect(parseSetLiteral('∅')).toEqual(S());
  });
  it('is null when it is not a set', () => {
    for (const bad of ['1, 2', '{1, 2', '{1,,2}', '{1, 2,}', '{{1}, 2}', '{a"b}', '', 'hello']) expect(parseSetLiteral(bad)).toBeNull();
  });
  it('writes sorted, numbers first, ∅ for nothing', () => {
    expect(formatSet(S(3, 1, 2))).toBe('{1, 2, 3}');
    expect(formatSet(['b', 2, 'a', 10, 1])).toBe('{1, 2, 10, a, b}');
    expect(formatSet(S())).toBe('∅');
    expect(formatSet(S(-1, 0.5, 0))).toBe('{-1, 0, 0.5}');
  });
  it('quotes text that would read back as something else', () => {
    expect(formatSet(S(1, '1'))).toBe('{1, "1"}');
    for (const s of [S('1', 'a,b', ' x', ''), S("it's", 'a"b'), S(1, '2')]) expect(parseSetLiteral(formatSet(s))).toEqual(s);
  });
  it('orders numbers before text, text by code unit', () => {
    expect(sortElems(['b', 'B', 2, 'a', -1])).toEqual([-1, 2, 'B', 'a', 'b']);
    expect(compareElems('a', 'b')).toBeLessThan(0);
    expect(compareElems(1, '1')).toBeLessThan(0);
    expect(compareElems(2, 2)).toBe(0);
  });
});

describe('Venn regions', () => {
  it('two sets: union, intersection, complement', () => {
    const u = vennRegions(E('A ∪ B')) as NonNullable<ReturnType<typeof vennRegions>>;
    expect(u.sets).toEqual(['A', 'B']);
    expect(u.regions.map((r) => r.label)).toEqual(['outside', 'B only', 'A only', 'A∩B']);
    expect(u.insideMasks).toEqual([1, 2, 3]);
    expect((vennRegions(E('A ∩ B')) as NonNullable<ReturnType<typeof vennRegions>>).insideMasks).toEqual([3]);
    expect((vennRegions(E("(A ∪ B)'")) as NonNullable<ReturnType<typeof vennRegions>>).insideMasks).toEqual([0]);
    expect((vennRegions(E('A Δ B')) as NonNullable<ReturnType<typeof vennRegions>>).insideMasks).toEqual([1, 2]);
  });
  it('three sets: eight regions with the first set as the high bit', () => {
    const d = vennRegions(E('A − (B ∪ C)')) as NonNullable<ReturnType<typeof vennRegions>>;
    expect(d.regions).toHaveLength(8);
    expect(d.insideMasks).toEqual([4]);
    expect(d.regions[4]).toEqual({ mask: 4, sets: ['A'], label: 'A only', inside: true });
    expect(d.regions[6].label).toBe('A∩B only');
    expect(d.regions[7].label).toBe('A∩B∩C');
    expect(d.regions[0].label).toBe('outside');
  });
  it('a single set is drawn with a second circle; U and ∅ need two too', () => {
    const a = vennRegions(E("A'")) as NonNullable<ReturnType<typeof vennRegions>>;
    expect(a.sets).toEqual(['A', 'B']);
    expect(a.insideMasks).toEqual([0, 1]);
    expect((vennRegions(E('C')) as NonNullable<ReturnType<typeof vennRegions>>).sets).toEqual(['A', 'C']);
    expect((vennRegions(E('U')) as NonNullable<ReturnType<typeof vennRegions>>).insideMasks).toEqual([0, 1, 2, 3]);
    expect((vennRegions(E('∅')) as NonNullable<ReturnType<typeof vennRegions>>).insideMasks).toEqual([]);
  });
  it('can draw more circles than the expression uses, but not fewer', () => {
    expect((vennRegions(E('A'), ['A', 'B', 'C']) as NonNullable<ReturnType<typeof vennRegions>>).insideMasks).toEqual([4, 5, 6, 7]);
    expect(vennRegions(E('A ∪ C'), ['A', 'B'])).toBeNull();
    expect(vennRegions(E('A'), ['A'])).toBeNull();
    expect(vennRegions(E('A ∪ B ∪ C ∪ D'))).toBeNull();
    expect(vennRegions(E('A'), ['A', 'B', 'C', 'D'])).toBeNull();
  });
  it('agrees with computing on real sets (random expressions)', () => {
    const rng = seeded(9);
    for (let i = 0; i < 120; i += 1) {
      const e = randomExpr(rng, ['A', 'B', 'C'], 4);
      const d = vennRegions(e, ['A', 'B', 'C']) as NonNullable<ReturnType<typeof vennRegions>>;
      // one element per region: the element's number is its mask
      const universe = new Set<Elem>(d.regions.map((r) => r.mask));
      const env = Object.fromEntries(['A', 'B', 'C'].map((name, j) => [name, new Set<Elem>(d.regions.filter((r) => ((r.mask >> (2 - j)) & 1) === 1).map((r) => r.mask))]));
      expect(sortElems(evalSets(e, env, universe))).toEqual(d.insideMasks);
    }
  });
});

describe('set identities', () => {
  it('(A ∪ B)′ = A′ ∩ B′', () => {
    const r = sameRegions(E("(A ∪ B)'"), E("A' ∩ B'"));
    expect(r).toEqual({ same: true, sets: ['A', 'B'], witness: null });
    expect(identityLaw(E("(A ∪ B)'"), E("A' ∩ B'"))).toBe('de-morgan');
  });
  it('gives the first region where two expressions differ', () => {
    expect(sameRegions(E('A ∪ B'), E('A ∩ B'))).toEqual({ same: false, sets: ['A', 'B'], witness: { mask: 1, label: 'B only', inA: true, inB: false } });
    expect(sameRegions(E('A − B'), E('B − A')).witness).toEqual({ mask: 1, label: 'B only', inA: false, inB: true });
    expect(sameRegions(E('A'), E('A ∪ C')).sets).toEqual(['A', 'C']);
    expect(sameRegions(E('A'), E('A ∪ C')).witness?.label).toBe('C only');
  });
  it('compares up to six sets', () => {
    const six = 'A ∪ B ∪ C ∪ D ∪ E ∪ F';
    expect(sameRegions(E(`(${six})'`), E("A' ∩ B' ∩ C' ∩ D' ∩ E' ∩ F'")).same).toBe(true);
    expect(sameRegions(E(six), E('A ∪ B ∪ C ∪ D ∪ E')).witness?.label).toBe('F only');
  });
  it('matches brute force over every pair of subsets of a two-element universe (random pairs)', () => {
    const rng = seeded(17);
    const universe = S(1, 2);
    const subsets = subsetsOf(universe) as Elem[][];
    let sameCount = 0;
    for (let i = 0; i < 150; i += 1) {
      const a = randomExpr(rng, ['A', 'B', 'C'], 3);
      // half the time compare with something that is certainly the same: a De Morgan rewrite
      const b = i % 2 === 0 ? { k: 'comp', a: { k: 'comp', a } } as SetExpr : randomExpr(rng, ['A', 'B', 'C'], 3);
      let brute = true;
      for (const x of subsets) for (const y of subsets) for (const z of subsets) {
        const env = { A: new Set(x), B: new Set(y), C: new Set(z) };
        if (formatSet(evalSets(a, env, universe)) !== formatSet(evalSets(b, env, universe))) brute = false;
      }
      expect(sameRegions(a, b).same).toBe(brute);
      if (brute) sameCount += 1;
    }
    expect(sameCount).toBeGreaterThan(70);
  });
  it('names the textbook laws', () => {
    const law = (a: string, b: string) => identityLaw(E(a), E(b));
    expect(law("(A ∩ B)'", "A' ∪ B'")).toBe('de-morgan');
    expect(law("A' ∩ B'", "(A ∪ B)'")).toBe('de-morgan');
    expect(law('A − (B ∪ C)', '(A − B) ∩ (A − C)')).toBe('de-morgan');
    expect(law('A ∩ (B ∪ C)', '(A ∩ B) ∪ (A ∩ C)')).toBe('distributive');
    expect(law('(B ∪ C) ∩ A', '(A ∩ B) ∪ (A ∩ C)')).toBe('distributive');
    expect(law('A ∪ (B ∩ C)', '(A ∪ B) ∩ (A ∪ C)')).toBe('distributive');
    expect(law('A ∪ (A ∩ B)', 'A')).toBe('absorption');
    expect(law('A ∩ (A ∪ B)', 'A')).toBe('absorption');
    expect(law("A''", 'A')).toBe('double-complement');
    expect(law("A ∪ A'", 'U')).toBe('complement');
    expect(law("A ∩ A'", '∅')).toBe('complement');
    expect(law('A ∪ ∅', 'A')).toBe('identity');
    expect(law('A ∩ U', 'A')).toBe('identity');
    expect(law('A ∪ U', 'U')).toBe('domination');
    expect(law('A ∩ ∅', '∅')).toBe('domination');
    expect(law('A ∪ A', 'A')).toBe('idempotent');
    expect(law('A − B', "A ∩ B'")).toBe('difference');
    expect(law('A Δ B', '(A − B) ∪ (B − A)')).toBe('symmetric-difference');
    expect(law('A Δ B', '(A ∪ B) − (A ∩ B)')).toBe('symmetric-difference');
    expect(law('A ∪ B', 'B ∪ A')).toBe('commutative');
    expect(law('(A ∩ B) ∩ C', 'A ∩ (B ∩ C)')).toBe('associative');
  });
  it('says identical, equal, or nothing', () => {
    expect(identityLaw(E('A ∪ B'), E('A | B'))).toBe('identical');
    expect(identityLaw(E("A ∪ (A' ∩ B)"), E('A ∪ B'))).toBe('equal');
    expect(identityLaw(E('A ∪ B'), E('A ∩ B'))).toBeNull();
  });
});

describe('counting', () => {
  it('inclusion-exclusion for two sets', () => {
    const r = inclusionExclusion({ a: 5, b: 4, ab: 2 });
    expect(r.union).toBe(7);
    expect(r.formula).toBe('|A∪B| = |A| + |B| − |A∩B|');
    expect(r.steps).toEqual(['|A∪B| = 5 + 4 − 2', '= 7']);
    expect(r.regions).toEqual([
      { mask: 1, label: 'B only', count: 2 },
      { mask: 2, label: 'A only', count: 3 },
      { mask: 3, label: 'A∩B', count: 2 },
    ]);
    expect([r.consistent, r.outside, r.sets]).toEqual([true, null, ['A', 'B']]);
  });
  it('counts what is in neither when the total is known', () => {
    const r = inclusionExclusion({ a: 5, b: 4, ab: 2, total: 10 });
    expect(r.outside).toBe(3);
    expect(r.regions[r.regions.length - 1]).toEqual({ mask: 0, label: 'outside', count: 3 });
  });
  it('three sets', () => {
    const r = inclusionExclusion({ a: 10, b: 8, c: 6, ab: 4, ac: 3, bc: 2, abc: 1 });
    expect(r.union).toBe(16);
    expect(r.formula).toBe('|A∪B∪C| = |A| + |B| + |C| − |A∩B| − |A∩C| − |B∩C| + |A∩B∩C|');
    expect(r.steps).toEqual(['|A∪B∪C| = 10 + 8 + 6 − 4 − 3 − 2 + 1', '= 16']);
    expect(Object.fromEntries(r.regions.map((x) => [x.label, x.count]))).toEqual({
      'C only': 2, 'B only': 3, 'B∩C only': 1, 'A only': 4, 'A∩C only': 2, 'A∩B only': 3, 'A∩B∩C': 1,
    });
    expect(r.regions.reduce((s, x) => s + x.count, 0)).toBe(16);
    expect(r.consistent).toBe(true);
  });
  it('rejects sizes that cannot all be true', () => {
    expect(inclusionExclusion({ a: 3, b: 4, ab: 5 }).consistent).toBe(false);
    expect(inclusionExclusion({ a: 3, b: 4, ab: -1 }).consistent).toBe(false);
    expect(inclusionExclusion({ a: 3.5, b: 4, ab: 1 }).consistent).toBe(false);
    expect(inclusionExclusion({ a: 5, b: 4, ab: 2, total: 6 }).consistent).toBe(false);
    expect(inclusionExclusion({ a: 10, b: 8, c: 6, ab: 4, ac: 3, bc: 2, abc: 3 }).consistent).toBe(false);
    expect(inclusionExclusion({ a: 3, b: 3, c: 3, ab: 1, ac: 1, bc: 1, abc: 2 }).consistent).toBe(false);
  });
  it('agrees with real sets (random)', () => {
    const rng = seeded(21);
    for (let t = 0; t < 40; t += 1) {
      const universe = new Set<Elem>(Array.from({ length: 12 }, (_, i) => i));
      const pick = () => new Set<Elem>([...universe].filter(() => rng() < 0.45));
      const env = { A: pick(), B: pick(), C: pick() };
      const size = (text: string) => evalSets(E(text), env, universe).size;
      const r = inclusionExclusion({ a: size('A'), b: size('B'), c: size('C'), ab: size('A ∩ B'), ac: size('A ∩ C'), bc: size('B ∩ C'), abc: size('A ∩ B ∩ C'), total: 12 });
      expect(r.union).toBe(size('A ∪ B ∪ C'));
      expect(r.outside).toBe(size("(A ∪ B ∪ C)'"));
      expect(r.consistent).toBe(true);
      const byLabel = Object.fromEntries(r.regions.map((x) => [x.label, x.count]));
      expect(byLabel['A only']).toBe(size('A − (B ∪ C)'));
      expect(byLabel['B∩C only']).toBe(size('B ∩ C − A'));
    }
  });
  it('cardinality counts different elements', () => {
    expect(cardinality(S(1, 2, 3))).toBe(3);
    expect(cardinality([1, 1, 2, '1'])).toBe(3);
    expect(cardinality(S())).toBe(0);
  });
  it('power set size is 2^n', () => {
    expect(powerSetSize(0)).toBe(1n);
    expect(powerSetSize(10)).toBe(1024n);
    expect(powerSetSize(64)).toBe(18446744073709551616n);
    expect(() => powerSetSize(-1)).toThrow(RangeError);
    expect(() => powerSetSize(2.5)).toThrow(RangeError);
  });
  it('Cartesian product size multiplies', () => {
    expect(cartesianProductSize([3, 4])).toBe(12n);
    expect(cartesianProductSize([2, 3, 5])).toBe(30n);
    expect(cartesianProductSize([])).toBe(1n);
    expect(cartesianProductSize([3, 0])).toBe(0n);
    expect(() => cartesianProductSize([-1])).toThrow(RangeError);
  });
  it('lists the Cartesian product in order, within a limit', () => {
    expect(cartesianProduct(S(2, 1), S('b', 'a'))).toEqual([[1, 'a'], [1, 'b'], [2, 'a'], [2, 'b']]);
    expect(cartesianProduct([1, 2, 3], [1, 2, 3, 4], 10)).toBeNull();
    expect(cartesianProduct([], [1])).toEqual([]);
  });
  it('lists every subset, smallest first', () => {
    expect(subsetsOf(S(3, 1, 2))).toEqual([[], [1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3]]);
    expect(subsetsOf(S())).toEqual([[]]);
    expect(subsetsOf([1, 1, 2])).toHaveLength(4);
    expect(subsetsOf(Array.from({ length: 10 }, (_, i) => i))).toHaveLength(1024);
    expect(subsetsOf(Array.from({ length: 11 }, (_, i) => i))).toBeNull();
    expect(subsetsOf([1, 2, 3, 4], 3)).toBeNull();
  });
});

const pairs = (...xs: [Elem, Elem][]): Pair[] => xs;
describe('relations', () => {
  it('"same parity" on 1..4 is an equivalence relation', () => {
    const r = relationProperties(pairs([1, 1], [1, 3], [3, 1], [3, 3], [2, 2], [2, 4], [4, 2], [4, 4]), [1, 2, 3, 4]);
    expect([r.reflexive.holds, r.symmetric.holds, r.transitive.holds, r.antisymmetric.holds]).toEqual([true, true, true, false]);
    expect(r.equivalence).toBe(true);
    expect(r.partialOrder).toBe(false);
    expect(r.classes).toEqual([[1, 3], [2, 4]]);
    expect(r.antisymmetric.witness).toEqual({ given: [[1, 3], [3, 1]], missing: null });
  });
  it('≤ on 1..3 is a partial order, not symmetric', () => {
    const le: [Elem, Elem][] = [];
    for (const x of [1, 2, 3]) for (const y of [1, 2, 3]) if (x <= y) le.push([x, y]);
    const r = relationProperties(le, S(3, 1, 2));
    expect([r.reflexive.holds, r.antisymmetric.holds, r.transitive.holds, r.partialOrder, r.equivalence]).toEqual([true, true, true, true, false]);
    expect(r.symmetric).toEqual({ holds: false, witness: { given: [[1, 2]], missing: [2, 1] } });
    expect(r.classes).toBeNull();
    expect(r.domain).toEqual([1, 2, 3]);
  });
  it('names the missing loop, the missing mirror pair and the missing shortcut', () => {
    expect(relationProperties(pairs([1, 1], [2, 2]), [1, 2, 3]).reflexive).toEqual({ holds: false, witness: { given: [], missing: [3, 3] } });
    const t = relationProperties(pairs([1, 1], [2, 2], [3, 3], [1, 2], [2, 3]), [1, 2, 3]);
    expect(t.transitive).toEqual({ holds: false, witness: { given: [[1, 2], [2, 3]], missing: [1, 3] } });
    expect(t.reflexive.holds).toBe(true);
    expect(t.partialOrder).toBe(false);
  });
  it('the empty relation: reflexive only on the empty domain', () => {
    const none = relationProperties([], []);
    expect([none.reflexive.holds, none.symmetric.holds, none.antisymmetric.holds, none.transitive.holds, none.equivalence]).toEqual([true, true, true, true, true]);
    expect(none.classes).toEqual([]);
    expect(relationProperties([], [1]).reflexive.holds).toBe(false);
    expect(relationProperties([], [1]).symmetric.holds).toBe(true);
  });
  it('sets aside pairs that leave the domain', () => {
    const r = relationProperties(pairs([1, 1], [1, 9], [9, 9]), [1]);
    expect(r.outside).toEqual([[1, 9], [9, 9]]);
    expect(r.reflexive.holds).toBe(true);
  });
  it('keeps 1 and "1" apart', () => {
    const r = relationProperties(pairs([1, 1], ['1', '1'], [1, '1']), [1, '1']);
    expect(r.symmetric.witness?.missing).toEqual(['1', 1]);
    expect(r.reflexive.holds).toBe(true);
    expect(r.transitive.holds).toBe(true);
  });
  it('matches the definitions on every relation over three elements', () => {
    const dom = [1, 2, 3];
    const all: [number, number][] = dom.flatMap((x) => dom.map((y): [number, number] => [x, y]));
    for (let bits = 0; bits < 512; bits += 1) {
      const rel = all.filter((_, i) => (bits >> i) & 1);
      const has = (x: number, y: number) => rel.some(([p, q]) => p === x && q === y);
      const r = relationProperties(rel, dom);
      expect(r.reflexive.holds).toBe(dom.every((x) => has(x, x)));
      expect(r.symmetric.holds).toBe(dom.every((x) => dom.every((y) => !has(x, y) || has(y, x))));
      expect(r.antisymmetric.holds).toBe(dom.every((x) => dom.every((y) => !(has(x, y) && has(y, x)) || x === y)));
      expect(r.transitive.holds).toBe(dom.every((x) => dom.every((y) => dom.every((z) => !(has(x, y) && has(y, z)) || has(x, z)))));
      for (const check of [r.reflexive, r.symmetric, r.antisymmetric, r.transitive]) expect(check.holds).toBe(check.witness === null);
    }
  });
});

describe('functions', () => {
  it('x → x + 1 (mod 3) is a bijection with an inverse', () => {
    const f = functionProperties(pairs([0, 1], [1, 2], [2, 0]), [0, 1, 2], [0, 1, 2]);
    expect([f.isFunction, f.injective.holds, f.surjective.holds, f.bijective]).toEqual([true, true, true, true]);
    expect(f.inverse).toEqual([[0, 2], [1, 0], [2, 1]]);
    expect(f.image).toEqual([0, 1, 2]);
    expect(f.problem).toBeNull();
  });
  it('injective but not surjective: names an output that is missed', () => {
    const f = functionProperties(pairs([1, 'a'], [2, 'b']), [1, 2], ['a', 'b', 'c']);
    expect([f.isFunction, f.injective.holds, f.surjective.holds, f.bijective]).toEqual([true, true, false, false]);
    expect(f.surjective.witness).toEqual({ y: 'c' });
    expect(f.inverse).toBeNull();
  });
  it('surjective but not injective: names two inputs with one output', () => {
    const f = functionProperties(pairs([1, 'a'], [2, 'a'], [3, 'b']), [1, 2, 3], ['a', 'b']);
    expect([f.injective.holds, f.surjective.holds, f.bijective]).toEqual([false, true, false]);
    expect(f.injective.witness).toEqual({ x1: 1, x2: 2, y: 'a' });
  });
  it('says what stops a rule from being a function', () => {
    expect(functionProperties(pairs([1, 'a']), [1, 2], ['a']).problem).toEqual({ kind: 'unmapped', x: 2 });
    expect(functionProperties(pairs([1, 'a'], [1, 'b']), [1], ['a', 'b']).problem).toEqual({ kind: 'two-images', x: 1, y1: 'a', y2: 'b' });
    expect(functionProperties(pairs([1, 'z']), [1], ['a']).problem).toEqual({ kind: 'outside-codomain', x: 1, y: 'z' });
    expect(functionProperties(pairs([1, 'a'], [9, 'a']), [1], ['a']).problem).toEqual({ kind: 'outside-domain', x: 9 });
    const bad = functionProperties(pairs([1, 'a'], [1, 'b']), [1], ['a', 'b']);
    expect([bad.isFunction, bad.bijective]).toEqual([false, false]);
  });
  it('a repeated pair is not two images', () => {
    expect(functionProperties(pairs([1, 'a'], [1, 'a']), [1], ['a']).isFunction).toBe(true);
  });
  it('takes a Map too', () => {
    const f = functionProperties(new Map<Elem, Elem>([[1, 10], [2, 20]]), S(2, 1), S(10, 20, 30));
    expect([f.isFunction, f.injective.holds, f.surjective.holds]).toEqual([true, true, false]);
    expect(f.surjective.witness).toEqual({ y: 30 });
    expect(f.image).toEqual([10, 20]);
  });
  it('keeps 1 and "1" apart', () => {
    const f = functionProperties(pairs([1, 'x'], ['1', 'x']), [1, '1'], ['x']);
    expect(f.injective.witness).toEqual({ x1: 1, x2: '1', y: 'x' });
  });
  it('matches the definitions on every rule from 3 inputs to 2 outputs and every partial one (brute force)', () => {
    const dom = [1, 2, 3];
    const cod = ['a', 'b'];
    for (let code = 0; code < 3 ** 3; code += 1) {
      const rule: [number, string][] = dom.flatMap((x, i) => { const pick = Math.floor(code / 3 ** i) % 3; return pick === 2 ? [] : [[x, cod[pick]] as [number, string]]; });
      const f = functionProperties(rule, dom, cod);
      const total = rule.length === 3;
      const outs = rule.map(([, y]) => y);
      expect(f.isFunction).toBe(total);
      expect(f.injective.holds).toBe(new Set(outs).size === outs.length);
      expect(f.surjective.holds).toBe(cod.every((y) => outs.includes(y)));
      expect(f.bijective).toBe(total && new Set(outs).size === outs.length && cod.every((y) => outs.includes(y)));
    }
  });
});
