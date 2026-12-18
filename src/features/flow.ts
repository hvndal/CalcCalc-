/**
 * The argument flow: what the "see why" picture of a checked argument is made of. Pure (no React), so it can be
 * tested. The screen (src/ui/Flow.tsx) draws it; the words come from i18n keys named here.
 *
 * Built from the engine's ArgumentCheck: the starting lines, a conclusion (or, for a slip, a fork), the one-line
 * caption for the named form, which truth-table rows light up, and the "change one thing" probe.
 */
import { equalFormula, type ArgumentCheck, type ArgumentForm, type ArgumentRow, type Env, type Formula } from '../engine/logic';
import type { MotionMode } from '../ui/motionPlan';

/** How long the token takes between two cards, and how long it rests on a card before moving on by itself. */
export const STEP_TRAVEL_MS = 200;
export const STEP_DWELL_MS = 520;

/** One tap-through example per named shape: the forms that follow, then the two slips. The text is formulas, not words. */
export const FORM_EXAMPLES: Record<ArgumentForm, string> = {
  'modus-ponens': 'p → q, p ∴ q',
  'modus-tollens': 'p → q, ¬q ∴ ¬p',
  'hypothetical-syllogism': 'p → q, q → r ∴ p → r',
  'disjunctive-syllogism': 'p ∨ q, ¬p ∴ q',
  contraposition: 'p → q ∴ ¬q → ¬p',
  'affirming-the-consequent': 'p → q, q ∴ p',
  'denying-the-antecedent': 'p → q, ¬p ∴ ¬q',
};

/** The order the example chips are shown in. */
export const EXAMPLE_ORDER: readonly ArgumentForm[] = [
  'modus-ponens', 'modus-tollens', 'hypothetical-syllogism', 'disjunctive-syllogism', 'contraposition',
  'affirming-the-consequent', 'denying-the-antecedent',
];

/**
 * The valid form each slip is usually mistaken for: the slip has the same look but the second step runs the wrong way.
 * Affirming the consequent looks like modus ponens; denying the antecedent looks like modus tollens.
 */
const NEAREST: Partial<Record<ArgumentForm, ArgumentForm>> = {
  'affirming-the-consequent': 'modus-ponens',
  'denying-the-antecedent': 'modus-tollens',
};

/** The nearest form that does follow, for a slip. null for a form that already follows, and for no form. */
export function nearestValidForm(form: ArgumentForm | null): ArgumentForm | null {
  return form ? NEAREST[form] ?? null : null;
}

// ---------------------------------------------------------------------------------------------
// the parts a form is made of

/** The pieces a form talks about, in the order its caption names them: a, b and (for a chain) c. */
export interface FlowRoles { a: Formula; b: Formula; c?: Formula }

const isNotOf = (x: Formula, of: Formula) => x.k === 'not' && equalFormula(x.a, of);

/**
 * Pulls the pieces a named form talks about out of the argument, so the caption can say them in the person's words.
 * The form must be the one the engine named for these exact lines; anything else returns null.
 */
export function formRoles(form: ArgumentForm | null, premises: readonly Formula[], conclusion: Formula): FlowRoles | null {
  if (!form) return null;
  if (form === 'contraposition') {
    const [p] = premises;
    return p && p.k === 'imp' ? { a: p.a, b: p.b } : null;
  }
  for (const [x, y] of [[premises[0], premises[1]], [premises[1], premises[0]]] as const) {
    if (!x || !y) continue;
    if (x.k === 'imp') {
      if (form === 'hypothetical-syllogism' && y.k === 'imp' && equalFormula(x.b, y.a) && conclusion.k === 'imp') return { a: x.a, b: x.b, c: y.b };
      if (form === 'modus-ponens' && equalFormula(y, x.a)) return { a: x.a, b: x.b };
      if (form === 'modus-tollens' && isNotOf(y, x.b)) return { a: x.a, b: x.b };
      if (form === 'affirming-the-consequent' && equalFormula(y, x.b)) return { a: x.a, b: x.b };
      if (form === 'denying-the-antecedent' && isNotOf(y, x.a)) return { a: x.a, b: x.b };
    }
    if (form === 'disjunctive-syllogism' && x.k === 'or') {
      // a is the side that is ruled out, b the side that is left
      if (isNotOf(y, x.a)) return { a: x.a, b: x.b };
      if (isNotOf(y, x.b)) return { a: x.b, b: x.a };
    }
  }
  return null;
}

/** The i18n key of the one-line caption: one per form, and one for an argument with no name. */
export function captionKey(form: ArgumentForm | null, valid: boolean): string {
  return form ? `logic.flow.${form}.caption` : valid ? 'logic.flow.generic.valid' : 'logic.flow.generic.invalid';
}

// ---------------------------------------------------------------------------------------------
// the flow itself

export type FlowStepKind = 'premise' | 'conclusion' | 'fork';
export interface FlowStep {
  kind: FlowStepKind;
  /** Which starting line, for a premise; the last line's position (the number of starting lines) otherwise. */
  index: number;
}

/** How a truth-table row is lit: it holds the argument up, or it breaks it. */
export type LitTone = 'support' | 'break';
export interface LitRow { index: number; tone: LitTone }

export interface FlowPlan {
  valid: boolean;
  form: ArgumentForm | null;
  /** The token visits these in order: every starting line, then the conclusion (it follows) or the fork (it does not). */
  steps: FlowStep[];
  /** The last step. */
  last: number;
  captionKey: string;
  /** For a slip, the form it is closest to that does follow. */
  nearest: ArgumentForm | null;
  /** The rows to light: the supporting rows; for a slip the breaking ones are tone 'break'. Never any other row. */
  lit: LitRow[];
  /** The first row that breaks it, or null when it follows. */
  breakRow: number | null;
}

export function buildFlow(check: ArgumentCheck, premiseCount: number): FlowPlan {
  const steps: FlowStep[] = Array.from({ length: premiseCount }, (_, i) => ({ kind: 'premise' as const, index: i }));
  steps.push({ kind: check.valid ? 'conclusion' : 'fork', index: premiseCount });
  const broken = new Set(check.counterexamples);
  return {
    valid: check.valid,
    form: check.form,
    steps,
    last: steps.length - 1,
    captionKey: captionKey(check.form, check.valid),
    nearest: check.valid ? null : nearestValidForm(check.form),
    lit: check.supporting.map((index) => ({ index, tone: broken.has(index) ? 'break' as const : 'support' as const })),
    breakRow: check.counterexamples.length ? check.counterexamples[0] : null,
  };
}

// ---------------------------------------------------------------------------------------------
// stepping

/** One tap: on to the next card; on the last card, start again. */
export function stepOnTap(step: number, last: number): { step: number; replay: boolean } {
  return step >= last ? { step: 0, replay: true } : { step: step + 1, replay: false };
}

export type FlowView = 'animated' | 'still' | 'list';

/**
 * How the flow is shown. Full motion: cards and a token that travels. A screenshot build: the cards at their end state,
 * no token travel. Reduce Motion and calm: a numbered list of the same steps, nothing moves.
 */
export function flowView(mode: MotionMode): FlowView {
  if (mode === 'full') return 'animated';
  if (mode === 'shot') return 'still';
  return 'list';
}

// ---------------------------------------------------------------------------------------------
// change one thing

/** The case the probe starts on: a row that holds the argument up, else the row that breaks it, else the first row. */
export function initialEnv(check: ArgumentCheck): Env {
  const i = check.supporting.length ? check.supporting[0] : 0;
  return check.rows[i]?.env ?? {};
}

/** The same case with one letter turned over. */
export function flipLetter(env: Env, letter: string): Env {
  return { ...env, [letter]: !env[letter] };
}

/** The row for this case, or -1. */
export function rowIndexOf(check: ArgumentCheck, env: Env): number {
  return check.rows.findIndex((r) => check.letters.every((l) => r.env[l] === env[l]));
}

/** holds: every starting line true and the last line true. breaks: every starting line true, last line false. idle: a starting line fails, so the case proves nothing. */
export type CaseStatus = 'holds' | 'breaks' | 'idle';
export function caseStatus(row: ArgumentRow): CaseStatus {
  if (!row.allPremises) return 'idle';
  return row.conclusion ? 'holds' : 'breaks';
}
