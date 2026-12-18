import {
  checkArgument, parseFormula, splitArgument, SLIPS, VALID_FORMS, type Formula,
} from '../../engine';
import {
  buildFlow, captionKey, caseStatus, EXAMPLE_ORDER, flipLetter, flowView, FORM_EXAMPLES, formRoles, initialEnv,
  nearestValidForm, rowIndexOf, stepOnTap,
} from '../flow';

const f = (s: string): Formula => {
  const r = parseFormula(s);
  if (!r.ok) throw new Error(s);
  return r.formula;
};
function load(text: string) {
  const { premises, conclusion } = splitArgument(text);
  const ps = premises.map(f);
  const c = f(conclusion as string);
  return { ps, c, check: checkArgument(ps, c)! };
}

describe('examples', () => {
  it('has exactly one example for every form, valid and slip', () => {
    expect(new Set(EXAMPLE_ORDER)).toEqual(new Set([...VALID_FORMS, ...SLIPS]));
    expect(Object.keys(FORM_EXAMPLES).sort()).toEqual([...EXAMPLE_ORDER].sort());
  });
  it.each(EXAMPLE_ORDER)('the example for %s is named as that form by the engine', (form) => {
    const { check } = load(FORM_EXAMPLES[form]);
    expect(check.form).toBe(form);
    expect(check.valid).toBe(!SLIPS.includes(form));
  });
});

describe('buildFlow', () => {
  it.each(VALID_FORMS)('%s: lines, then the conclusion, lit rows are exactly the supporting rows with a true conclusion', (form) => {
    const { ps, check } = load(FORM_EXAMPLES[form]);
    const plan = buildFlow(check, ps.length);
    expect(plan.valid).toBe(true);
    expect(plan.steps.map((s) => s.kind)).toEqual([...ps.map(() => 'premise'), 'conclusion']);
    expect(plan.last).toBe(ps.length);
    expect(plan.lit.map((r) => r.index)).toEqual(check.supporting);
    expect(plan.lit.every((r) => r.tone === 'support')).toBe(true);
    // the conclusion is true in every lit row: that is what "valid" means
    for (const r of plan.lit) expect(check.rows[r.index].conclusion).toBe(true);
    expect(plan.breakRow).toBeNull();
    expect(plan.nearest).toBeNull();
    expect(plan.captionKey).toBe(`logic.flow.${form}.caption`);
  });

  it.each(SLIPS)('%s: ends at a fork, lights the breaking row, names the nearest valid form', (form) => {
    const { ps, check } = load(FORM_EXAMPLES[form]);
    const plan = buildFlow(check, ps.length);
    expect(plan.valid).toBe(false);
    expect(plan.steps[plan.last].kind).toBe('fork');
    expect(plan.breakRow).toBe(check.counterexamples[0]);
    const breaking = plan.lit.filter((r) => r.tone === 'break').map((r) => r.index);
    expect(breaking).toEqual(check.counterexamples);
    expect(breaking.length).toBeGreaterThan(0);
    for (const i of breaking) {
      expect(check.rows[i].allPremises).toBe(true);
      expect(check.rows[i].conclusion).toBe(false);
    }
    // every lit row is a supporting row, and no other row is lit
    expect(plan.lit.map((r) => r.index)).toEqual(check.supporting);
    expect(plan.nearest).not.toBeNull();
    expect(VALID_FORMS).toContain(plan.nearest);
  });

  it('maps each slip to the valid form it is mistaken for', () => {
    expect(nearestValidForm('affirming-the-consequent')).toBe('modus-ponens');
    expect(nearestValidForm('denying-the-antecedent')).toBe('modus-tollens');
    expect(nearestValidForm('modus-ponens')).toBeNull();
    expect(nearestValidForm(null)).toBeNull();
  });

  it('an argument with no name still gets a generic caption and a plan', () => {
    const { ps, check } = load('p ∧ q ∴ p');
    expect(check.form).toBeNull();
    const plan = buildFlow(check, ps.length);
    expect(plan.captionKey).toBe('logic.flow.generic.valid');
    expect(plan.steps).toHaveLength(2);
    const bad = load('p ∨ q ∴ p');
    expect(buildFlow(bad.check, 1).captionKey).toBe('logic.flow.generic.invalid');
    expect(captionKey(null, false)).toBe('logic.flow.generic.invalid');
  });

  it('lines that can never all be true: valid, nothing lit', () => {
    const { ps, check } = load('p, ¬p ∴ q');
    const plan = buildFlow(check, ps.length);
    expect(plan.valid).toBe(true);
    expect(plan.lit).toEqual([]);
  });

  it('a slip with a supporting row that does not break it lights that row as support', () => {
    // p → q, q ∴ p: rows p=T,q=T supports; p=F,q=T breaks
    const { ps, check } = load('p → q, q ∴ p');
    const plan = buildFlow(check, ps.length);
    expect(plan.lit.map((r) => r.tone).sort()).toEqual(['break', 'support']);
  });
});

describe('formRoles', () => {
  it.each(EXAMPLE_ORDER)('finds the pieces for %s', (form) => {
    const { ps, c } = load(FORM_EXAMPLES[form]);
    const roles = formRoles(form, ps, c);
    expect(roles).not.toBeNull();
    expect(roles!.a).toBeDefined();
    expect(roles!.b).toBeDefined();
    expect(!!roles!.c).toBe(form === 'hypothetical-syllogism');
  });
  it('finds them whichever order the lines are written in', () => {
    const { ps, c } = load('p, p → q ∴ q');
    expect(formRoles('modus-ponens', ps, c)).toEqual({ a: f('p'), b: f('q') });
    const ds = load('¬q, p ∨ q ∴ p');
    expect(formRoles('disjunctive-syllogism', ds.ps, ds.c)).toEqual({ a: f('q'), b: f('p') });
  });
  it('says nothing for no form, and for a form that does not match the lines', () => {
    const { ps, c } = load('p → q, p ∴ q');
    expect(formRoles(null, ps, c)).toBeNull();
    expect(formRoles('modus-tollens', ps, c)).toBeNull();
  });
});

describe('stepping', () => {
  it('advances, and replays after the last card', () => {
    expect(stepOnTap(0, 2)).toEqual({ step: 1, replay: false });
    expect(stepOnTap(1, 2)).toEqual({ step: 2, replay: false });
    expect(stepOnTap(2, 2)).toEqual({ step: 0, replay: true });
  });
  it('shows the right view for each motion mode', () => {
    expect(flowView('full')).toBe('animated');
    expect(flowView('shot')).toBe('still');
    expect(flowView('reduced')).toBe('list');
    expect(flowView('calm')).toBe('list');
  });
});

describe('change one thing', () => {
  it('starts on a case that holds the argument up', () => {
    const { check } = load('p → q, p ∴ q');
    const env = initialEnv(check);
    expect(caseStatus(check.rows[rowIndexOf(check, env)])).toBe('holds');
  });
  it('a valid argument never breaks, whatever is flipped', () => {
    for (const form of VALID_FORMS) {
      const { check } = load(FORM_EXAMPLES[form]);
      for (const l of check.letters) {
        const row = check.rows[rowIndexOf(check, flipLetter(initialEnv(check), l))];
        expect(caseStatus(row)).not.toBe('breaks');
      }
    }
  });
  it('a slip breaks after the right flip', () => {
    const { check } = load('p → q, q ∴ p');
    const start = initialEnv(check); // p=T,q=T
    expect(caseStatus(check.rows[rowIndexOf(check, start)])).toBe('holds');
    const flipped = flipLetter(start, 'p'); // p=F,q=T: both lines true, last line false
    expect(caseStatus(check.rows[rowIndexOf(check, flipped)])).toBe('breaks');
    expect(flipLetter(flipped, 'p')).toEqual(start);
  });
  it('flipping a letter that kills a starting line is idle', () => {
    const { check } = load('p → q, p ∴ q');
    const row = check.rows[rowIndexOf(check, flipLetter(initialEnv(check), 'q'))]; // p=T,q=F: p→q fails
    expect(caseStatus(row)).toBe('idle');
  });
  it('rowIndexOf finds every row and -1 for none', () => {
    const { check } = load('p → q ∴ ¬q → ¬p');
    check.rows.forEach((r, i) => expect(rowIndexOf(check, r.env)).toBe(i));
    expect(rowIndexOf(check, { p: true })).toBe(-1);
  });
  it('initialEnv for a slip with no supporting row falls back to the first row', () => {
    const { check } = load('p, ¬p ∴ q');
    expect(initialEnv(check)).toEqual(check.rows[0].env);
  });
});
