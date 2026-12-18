/**
 * Grade point average, exact (Rat): the 4.0 scale, optional weighting, credits, and a cumulative GPA that carries a
 * prior GPA and prior credits forward.
 *
 *   GPA = sum(credits * points) / sum(credits)           points = the letter's points (+ a level bonus when weighted)
 *   cumulative = (priorGpa * priorCredits + sum(credits * points)) / (priorCredits + sum(credits))
 *
 * The letter-to-points table is data the person can edit (schools differ: A+ may be 4.0 or 4.3). The default is the
 * common US 4.0 scale with plus and minus. Weighting adds a bonus per course level (honors +0.5, AP/IB +1.0 by
 * default, also editable) to every PASSING course: a course whose base points are 0 (an F) gets no bonus. Nothing
 * rounds until the end: `gpa` is exact and `shown` is that value rounded half up to two decimals. The result says
 * which table and bonuses it used, so the screen can show its assumptions.
 */
import { Rat } from './rat';
import { roundMinor } from './money';

export interface GradeRow { letter: string; points: Rat }
export type GradeTable = readonly GradeRow[];

const R = (s: string): Rat => Rat.of(s);

/** The common US 4.0 scale. Editable: pass your own table to `gpa`. */
export const DEFAULT_GRADE_TABLE: GradeTable = [
  { letter: 'A+', points: R('4.0') },
  { letter: 'A', points: R('4.0') },
  { letter: 'A-', points: R('3.7') },
  { letter: 'B+', points: R('3.3') },
  { letter: 'B', points: R('3.0') },
  { letter: 'B-', points: R('2.7') },
  { letter: 'C+', points: R('2.3') },
  { letter: 'C', points: R('2.0') },
  { letter: 'C-', points: R('1.7') },
  { letter: 'D+', points: R('1.3') },
  { letter: 'D', points: R('1.0') },
  { letter: 'D-', points: R('0.7') },
  { letter: 'F', points: R('0.0') },
];

export type CourseLevel = 'regular' | 'honors' | 'ap';
export type LevelBonus = Readonly<Record<CourseLevel, Rat>>;
export const DEFAULT_LEVEL_BONUS: LevelBonus = { regular: Rat.ZERO, honors: R('0.5'), ap: Rat.ONE };

export type GradeErrorCode =
  | 'unknown-grade' // a letter that is not in the table (`index` says which course)
  | 'credits' // a course's credits are negative or absurd (`index`)
  | 'points' // numeric points outside 0..10 (`index`)
  | 'no-credits' // nothing to average: total credits are 0
  | 'too-many' // more courses than MAX_COURSES
  | 'prior' // prior GPA or credits invalid
  | 'table'; // the table has no rows, an empty or repeated letter, or points outside 0..10

export type GradeResult<T> = { ok: true; value: T } | { ok: false; code: GradeErrorCode; index?: number };
const fail = (code: GradeErrorCode, index?: number): { ok: false; code: GradeErrorCode; index?: number } =>
  index === undefined ? { ok: false, code } : { ok: false, code, index };

export const MAX_COURSES = 100;
export const MAX_CREDITS = 100;
export const MAX_POINTS = 10;
export const MAX_PRIOR_CREDITS = 2000;

export interface Course {
  name?: string;
  /** Credit hours (may be fractional, e.g. 0.5 or 1.5). */
  credits: Rat;
  /** A letter from the table ("B+", "b+", "B−") or the points themselves as a Rat. */
  grade: string | Rat;
  level?: CourseLevel;
}

export interface GpaOptions {
  table?: GradeTable;
  /** Apply the level bonus. Off = a plain (unweighted) GPA. */
  weighted?: boolean;
  bonus?: LevelBonus;
  /** GPA and credits earned before these courses. Gives a cumulative GPA as well as the term GPA. */
  prior?: { gpa: Rat; credits: Rat };
}

export interface CourseRow {
  index: number;
  name: string | null;
  credits: Rat;
  /** The grade as typed (the points, as text, when numbers were given). */
  grade: string;
  basePoints: Rat;
  bonus: Rat;
  points: Rat;
  /** credits * points */
  qualityPoints: Rat;
}

export interface Cumulative {
  priorGpa: Rat;
  priorCredits: Rat;
  priorQualityPoints: Rat;
  credits: Rat;
  qualityPoints: Rat;
  gpa: Rat;
  shown: Rat;
}

export interface Gpa {
  rows: CourseRow[];
  credits: Rat;
  qualityPoints: Rat;
  gpa: Rat;
  /** gpa rounded half up to 2 decimals. */
  shown: Rat;
  weighted: boolean;
  cumulative: Cumulative | null;
  /** i18n keys of the assumption notes the screen shows under the result. */
  noteKeys: readonly string[];
}

const TEN = Rat.of(MAX_POINTS);
const normLetter = (s: string): string => s.trim().toUpperCase().replace(/[−–]/g, '-');

/** A table must have rows, non-empty distinct letters (ignoring case) and points in 0..10. */
export function validateGradeTable(table: GradeTable): GradeResult<GradeTable> {
  if (table.length === 0) return fail('table');
  const seen = new Set<string>();
  for (const row of table) {
    const key = normLetter(row.letter);
    if (!key || seen.has(key) || row.points.sign() < 0 || row.points.gt(TEN)) return fail('table');
    seen.add(key);
  }
  return { ok: true, value: table };
}

/** Points for a letter, or null when it is not in the table. */
export function pointsFor(letter: string, table: GradeTable = DEFAULT_GRADE_TABLE): Rat | null {
  const key = normLetter(letter);
  return table.find((r) => normLetter(r.letter) === key)?.points ?? null;
}

export function gpa(courses: readonly Course[], opts: GpaOptions = {}): GradeResult<Gpa> {
  const table = opts.table ?? DEFAULT_GRADE_TABLE;
  const weighted = opts.weighted ?? false;
  const bonuses = opts.bonus ?? DEFAULT_LEVEL_BONUS;
  const tableOk = validateGradeTable(table);
  if (!tableOk.ok) return tableOk;
  if (courses.length > MAX_COURSES) return fail('too-many');
  for (const b of Object.values(bonuses)) if (b.sign() < 0 || b.gt(TEN)) return fail('table');

  const rows: CourseRow[] = [];
  let credits = Rat.ZERO;
  let quality = Rat.ZERO;
  for (let i = 0; i < courses.length; i++) {
    const c = courses[i];
    if (c.credits.sign() < 0 || c.credits.gt(Rat.of(MAX_CREDITS))) return fail('credits', i);
    let base: Rat;
    let shownGrade: string;
    if (typeof c.grade === 'string') {
      const p = pointsFor(c.grade, table);
      if (p === null) return fail('unknown-grade', i);
      base = p;
      shownGrade = c.grade.trim();
    } else {
      if (c.grade.sign() < 0 || c.grade.gt(TEN)) return fail('points', i);
      base = c.grade;
      shownGrade = c.grade.toString();
    }
    const bonus = weighted && base.sign() > 0 ? bonuses[c.level ?? 'regular'] : Rat.ZERO;
    const points = base.add(bonus);
    const qualityPoints = c.credits.mul(points);
    credits = credits.add(c.credits);
    quality = quality.add(qualityPoints);
    rows.push({ index: i, name: c.name ?? null, credits: c.credits, grade: shownGrade, basePoints: base, bonus, points, qualityPoints });
  }
  if (credits.sign() === 0) return fail('no-credits');
  const value = quality.div(credits);

  let cumulative: Cumulative | null = null;
  if (opts.prior) {
    const { gpa: pg, credits: pc } = opts.prior;
    if (pg.sign() < 0 || pg.gt(TEN) || pc.sign() < 0 || pc.gt(Rat.of(MAX_PRIOR_CREDITS))) return fail('prior');
    const priorQ = pg.mul(pc);
    const totalCredits = pc.add(credits);
    const cg = priorQ.add(quality).div(totalCredits);
    cumulative = { priorGpa: pg, priorCredits: pc, priorQualityPoints: priorQ, credits: totalCredits, qualityPoints: priorQ.add(quality), gpa: cg, shown: roundMinor(cg, 2) };
  }

  return {
    ok: true,
    value: {
      rows,
      credits,
      qualityPoints: quality,
      gpa: value,
      shown: roundMinor(value, 2),
      weighted,
      cumulative,
      noteKeys: weighted ? GPA_NOTE_KEYS_WEIGHTED : GPA_NOTE_KEYS,
    },
  };
}

/** i18n keys of the assumption notes (the scale is editable; schools differ). */
export const GPA_NOTE_KEYS = ['grades.note.scale', 'grades.note.school'] as const;
export const GPA_NOTE_KEYS_WEIGHTED = ['grades.note.scale', 'grades.note.weighted', 'grades.note.school'] as const;
