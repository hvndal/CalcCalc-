/**
 * The GPA screen's logic, pure: the course rows and the grade scale as typed, turned into the engine's input, and the
 * working of the result as printed lines. The arithmetic is src/engine/grades.ts. Every error says where it is (a course
 * row, a row of the scale, a bonus, the prior GPA) so the screen can point at it.
 */
import { Rat } from '../../engine/rat';
import { parseNumber } from '../../engine/format';
import { EN, type NumberSyntax } from '../../engine/numberSyntax';
import {
  DEFAULT_GRADE_TABLE, DEFAULT_LEVEL_BONUS, gpa, MAX_COURSES, MAX_POINTS, MAX_PRIOR_CREDITS, pointsFor, validateGradeTable,
  type Course, type CourseLevel, type Gpa, type GradeTable,
} from '../../engine/grades';
import { parseAmount } from '../../features/money';
import { shownFixed, shownNumber } from '../everyday/format';

export interface RowState { id: number; grade: string; credits: string; level: CourseLevel }

/** The scale as typed: points for each letter of the default table (same order), and the two level bonuses. */
export interface ScaleState { points: string[]; honors: string; ap: string }

export interface PriorState { on: boolean; gpa: string; credits: string }

/** The prior fields the screen marks: unreadable, or outside what the engine takes. */
export type PriorField = 'gpa' | 'credits';

/** Which prior fields cannot be used: missing or unreadable, or below 0 or above the engine's limits. */
function priorFields(gpa: Rat | null | undefined, credits: Rat | null | undefined): PriorField[] {
  const bad: PriorField[] = [];
  if (!gpa || gpa.sign() < 0 || gpa.gt(Rat.of(MAX_POINTS))) bad.push('gpa');
  if (!credits || credits.sign() < 0 || credits.gt(Rat.of(MAX_PRIOR_CREDITS))) bad.push('credits');
  return bad;
}

export const defaultScale = (): ScaleState => ({
  points: DEFAULT_GRADE_TABLE.map((r) => plainPoints(r.points)),
  honors: plainPoints(DEFAULT_LEVEL_BONUS.honors),
  ap: plainPoints(DEFAULT_LEVEL_BONUS.ap),
});

/** "4.0" for 4, "3.7" for 37/10: one decimal, the way the scale is written. */
function plainPoints(r: Rat): string {
  return shownNumber(r, EN, 4).includes('.') ? shownNumber(r, EN, 4) : `${shownNumber(r, EN, 4)}.0`;
}

export const emptyRow = (id: number): RowState => ({ id, grade: '', credits: '', level: 'regular' });
export const isBlankRow = (r: RowState): boolean => !r.grade.trim() && !r.credits.trim();

export type GradeProblem =
  | { where: 'course'; index: number; field: 'grade' | 'credits'; code: 'missingGrade' | 'unknownGrade' | 'missingCredits' | 'credits' | 'points'; grade: string }
  | { where: 'scale'; index: number; letter: string }
  | { where: 'bonus'; index: 0 | 1 }
  | { where: 'prior'; fields: PriorField[] }
  | { where: 'count' }
  | { where: 'noCredits' };

export type GradeBuild =
  | { kind: 'empty' } // nothing typed yet
  | { kind: 'problem'; problem: GradeProblem }
  | { kind: 'ok'; result: Gpa; /** For each engine course, the number of the row it came from (0-based). */ rowOf: number[]; table: GradeTable };

/**
 * The grade scale as the engine's table, or the first row that is not a number from 0 to 10. The two level bonuses
 * are read only for a weighted GPA: unweighted, their fields are hidden and they count for nothing, so they are 0 and
 * a leftover bad bonus can neither block the result nor point at a field the screen does not show.
 */
export function readScale(scale: ScaleState, syntax: NumberSyntax = EN, weighted = true): { ok: true; table: GradeTable; honors: Rat; ap: Rat } | { ok: false; problem: GradeProblem } {
  const rows: { letter: string; points: Rat }[] = [];
  for (let i = 0; i < DEFAULT_GRADE_TABLE.length; i++) {
    const p = parseAmount(scale.points[i] ?? '', syntax);
    const letter = DEFAULT_GRADE_TABLE[i].letter;
    if (!p || p.gt(Rat.of(MAX_POINTS))) return { ok: false, problem: { where: 'scale', index: i, letter } };
    rows.push({ letter, points: p });
  }
  const table = validateGradeTable(rows);
  if (!table.ok) return { ok: false, problem: { where: 'scale', index: 0, letter: DEFAULT_GRADE_TABLE[0].letter } };
  if (!weighted) return { ok: true, table: table.value, honors: Rat.ZERO, ap: Rat.ZERO };
  const honors = parseAmount(scale.honors, syntax);
  const ap = parseAmount(scale.ap, syntax);
  if (!honors || honors.gt(Rat.of(MAX_POINTS))) return { ok: false, problem: { where: 'bonus', index: 0 } };
  if (!ap || ap.gt(Rat.of(MAX_POINTS))) return { ok: false, problem: { where: 'bonus', index: 1 } };
  return { ok: true, table: table.value, honors, ap };
}

/**
 * Rows + scale + options to a GPA. A row with nothing typed is left out. A grade is a letter of the scale, or the
 * points themselves as a number ("3.5"); credits are a non-negative number.
 */
export function buildGpa(rows: readonly RowState[], scale: ScaleState, opts: { weighted: boolean; prior: PriorState }, syntax: NumberSyntax = EN): GradeBuild {
  const used = rows.map((r, i) => ({ r, i })).filter((x) => !isBlankRow(x.r));
  const priorTyped = opts.prior.on && (opts.prior.gpa.trim() || opts.prior.credits.trim());
  if (used.length === 0 && !priorTyped) return { kind: 'empty' };
  if (used.length > MAX_COURSES) return { kind: 'problem', problem: { where: 'count' } };

  const sc = readScale(scale, syntax, opts.weighted);
  if (!sc.ok) return { kind: 'problem', problem: sc.problem };

  const courses: Course[] = [];
  const rowOf: number[] = [];
  for (const { r, i } of used) {
    const g = r.grade.trim();
    if (!g) return { kind: 'problem', problem: { where: 'course', index: i, field: 'grade', code: 'missingGrade', grade: g } };
    if (!r.credits.trim()) return { kind: 'problem', problem: { where: 'course', index: i, field: 'credits', code: 'missingCredits', grade: g } };
    const credits = parseAmount(r.credits, syntax);
    if (!credits) return { kind: 'problem', problem: { where: 'course', index: i, field: 'credits', code: 'credits', grade: g } };
    let grade: string | Rat = g;
    if (pointsFor(g, sc.table) === null) {
      const pts = parseNumber(g, syntax);
      if (!pts || pts.sign() < 0) return { kind: 'problem', problem: { where: 'course', index: i, field: 'grade', code: 'unknownGrade', grade: g } };
      grade = pts;
    }
    courses.push({ credits, grade, level: r.level });
    rowOf.push(i);
  }

  let prior: { gpa: Rat; credits: Rat } | undefined;
  if (opts.prior.on) {
    const pg = parseAmount(opts.prior.gpa, syntax);
    const pc = parseAmount(opts.prior.credits, syntax);
    if (!pg || !pc) return { kind: 'problem', problem: { where: 'prior', fields: priorFields(pg, pc) } };
    prior = { gpa: pg, credits: pc };
  }

  const r = gpa(courses, {
    table: sc.table,
    weighted: opts.weighted,
    bonus: { regular: Rat.ZERO, honors: sc.honors, ap: sc.ap },
    prior,
  });
  if (r.ok) return { kind: 'ok', result: r.value, rowOf, table: sc.table };
  switch (r.code) {
    case 'no-credits': return { kind: 'problem', problem: { where: 'noCredits' } };
    case 'prior': return { kind: 'problem', problem: { where: 'prior', fields: prior ? priorFields(prior.gpa, prior.credits) : [] } };
    case 'too-many': return { kind: 'problem', problem: { where: 'count' } };
    case 'credits': return { kind: 'problem', problem: { where: 'course', index: rowOf[r.index ?? 0] ?? 0, field: 'credits', code: 'credits', grade: '' } };
    case 'points': return { kind: 'problem', problem: { where: 'course', index: rowOf[r.index ?? 0] ?? 0, field: 'grade', code: 'points', grade: '' } };
    case 'unknown-grade': return { kind: 'problem', problem: { where: 'course', index: rowOf[r.index ?? 0] ?? 0, field: 'grade', code: 'unknownGrade', grade: '' } };
    default: return { kind: 'problem', problem: { where: 'scale', index: 0, letter: DEFAULT_GRADE_TABLE[0].letter } };
  }
}

const joinPlus = (parts: string[]): string => parts.join(' + ');

/** The printed working: one line per course, the totals, the division. `rowLabel` names a course by its row number. */
export function gpaSums(
  g: Gpa,
  rowOf: readonly number[],
  names: { course: (n: number, grade: string) => string; quality: string; credits: string; gpa: string; prior: string; cumulative: string },
  syntax: NumberSyntax = EN,
): { name: string; sum: string }[] {
  const n = (r: Rat) => shownNumber(r, syntax, 6);
  const out: { name: string; sum: string }[] = [];
  for (const row of g.rows) {
    const label = names.course((rowOf[row.index] ?? row.index) + 1, row.grade);
    const pts = row.bonus.sign() > 0 ? `(${n(row.basePoints)} + ${n(row.bonus)})` : n(row.points);
    out.push({ name: label, sum: `${n(row.credits)} × ${pts} = ${n(row.qualityPoints)}` });
  }
  const q = g.rows.map((r) => n(r.qualityPoints));
  const c = g.rows.map((r) => n(r.credits));
  if (g.rows.length > 1) {
    out.push({ name: names.quality, sum: `${joinPlus(q)} = ${n(g.qualityPoints)}` });
    out.push({ name: names.credits, sum: `${joinPlus(c)} = ${n(g.credits)}` });
  }
  out.push({ name: names.gpa, sum: `${n(g.qualityPoints)} ÷ ${n(g.credits)} → ${shownFixed(g.gpa, syntax, 2)}` });
  if (g.cumulative) {
    const cu = g.cumulative;
    out.push({ name: names.prior, sum: `${n(cu.priorGpa)} × ${n(cu.priorCredits)} = ${n(cu.priorQualityPoints)}` });
    out.push({ name: names.cumulative, sum: `(${n(cu.priorQualityPoints)} + ${n(g.qualityPoints)}) ÷ (${n(cu.priorCredits)} + ${n(g.credits)}) = ${n(cu.qualityPoints)} ÷ ${n(cu.credits)} → ${shownFixed(cu.gpa, syntax, 2)}` });
  }
  return out;
}
