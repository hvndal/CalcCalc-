import { Rat } from '../rat';
import { DEFAULT_GRADE_TABLE, MAX_COURSES, gpa, pointsFor, validateGradeTable, type Course } from '../grades';

const R = (s: string | number) => Rat.of(s);
const val = <T,>(r: { ok: boolean; value?: T; code?: string }): T => {
  if (!r.ok) throw new Error(`expected ok, got ${r.code}`);
  return r.value as T;
};
const code = (r: { ok: boolean; code?: string; index?: number }) => (r.ok ? 'ok' : r.index === undefined ? r.code : `${r.code}@${r.index}`);
const C = (credits: string | number, grade: string | Rat, level?: Course['level']): Course => ({ credits: R(credits), grade, level });

describe('GPA, 4.0 scale', () => {
  const term: Course[] = [C(3, 'A'), C(4, 'B+'), C(3, 'C'), C(2, 'A-')];
  it('3A + 4 B+ + 3 C + 2 A-: (12 + 13.2 + 6 + 7.4) / 12 = 38.6 / 12 = 3.2166 -> 3.22', () => {
    const g = val(gpa(term));
    expect(g.credits.toString()).toBe('12');
    expect(g.qualityPoints.toString()).toBe(R('38.6').toString());
    expect(g.gpa.toString()).toBe(R('38.6').div(R(12)).toString());
    expect(g.shown.toString()).toBe(R('3.22').toString());
    expect(g.weighted).toBe(false);
    expect(g.cumulative).toBeNull();
    expect(g.rows.map((r) => r.qualityPoints.toString())).toEqual(['12', R('13.2').toString(), '6', R('7.4').toString()]);
    expect(g.noteKeys).toEqual(['grades.note.scale', 'grades.note.school']);
  });
  it('the table: A 4.0, A- 3.7, B+ 3.3, B 3.0, B- 2.7, C+ 2.3, C 2.0, C- 1.7, D+ 1.3, D 1.0, D- 0.7, F 0', () => {
    const pts = DEFAULT_GRADE_TABLE.map((r) => `${r.letter}:${r.points.toNumber()}`);
    expect(pts).toEqual(['A+:4', 'A:4', 'A-:3.7', 'B+:3.3', 'B:3', 'B-:2.7', 'C+:2.3', 'C:2', 'C-:1.7', 'D+:1.3', 'D:1', 'D-:0.7', 'F:0']);
  });
  it('letters are matched without regard to case, spaces or the typographic minus', () => {
    expect(pointsFor(' b+ ')!.toString()).toBe(R('3.3').toString());
    expect(pointsFor('B−')!.toString()).toBe(R('2.7').toString());
    expect(pointsFor('b–')!.toString()).toBe(R('2.7').toString());
    expect(pointsFor('E')).toBeNull();
    expect(pointsFor('')).toBeNull();
  });
  it('rounds half up to two decimals', () => {
    // (3.25 + 3.0) / 2 = 3.125 -> 3.13
    expect(val(gpa([C(1, R('3.25')), C(1, R(3))])).shown.toString()).toBe(R('3.13').toString());
  });
  it('fractional credits, and a zero-credit course counts for nothing', () => {
    const g = val(gpa([C('0.5', 'A'), C('1.5', 'B'), C(0, 'F')]));
    expect(g.credits.toString()).toBe('2');
    expect(g.gpa.toString()).toBe(R('6.5').div(R(2)).toString()); // 2 + 4.5 = 6.5
  });
  it('an all-F term is 0.00', () => {
    expect(val(gpa([C(3, 'F'), C(4, 'f')])).shown.toString()).toBe('0');
  });
  it('numeric points can be used instead of a letter', () => {
    expect(val(gpa([C(3, R('3.5')), C(3, R('2.5'))])).gpa.toString()).toBe('3');
  });
});

describe('weighted GPA', () => {
  const term: Course[] = [C(3, 'A'), C(4, 'B+', 'honors'), C(3, 'C'), C(2, 'A-', 'ap')];
  it('honors +0.5, AP +1.0: (12 + 15.2 + 6 + 9.4) / 12 = 42.6 / 12 = 3.55', () => {
    const g = val(gpa(term, { weighted: true }));
    expect(g.qualityPoints.toString()).toBe(R('42.6').toString());
    expect(g.gpa.toString()).toBe(R('3.55').toString());
    expect(g.shown.toString()).toBe(R('3.55').toString());
    expect(g.weighted).toBe(true);
    expect(g.rows[1]).toMatchObject({ bonus: R('0.5'), points: R('3.8') });
    expect(g.noteKeys).toContain('grades.note.weighted');
  });
  it('the same courses unweighted ignore the levels', () => {
    expect(val(gpa(term)).shown.toString()).toBe(R('3.22').toString());
  });
  it('a failed course gets no bonus; a D does', () => {
    expect(val(gpa([C(3, 'F', 'ap')], { weighted: true })).gpa.toString()).toBe('0');
    expect(val(gpa([C(1, 'D', 'ap')], { weighted: true })).gpa.toString()).toBe('2');
  });
  it('bonuses are editable', () => {
    const g = val(gpa([C(1, 'A', 'honors')], { weighted: true, bonus: { regular: R(0), honors: R('0.25'), ap: R(2) } }));
    expect(g.gpa.toString()).toBe(R('4.25').toString());
  });
});

describe('cumulative GPA', () => {
  it('3.50 over 60 earned credits, then this term: (210 + 38.6) / 72 = 3.4527 -> 3.45', () => {
    const g = val(gpa([C(3, 'A'), C(4, 'B+'), C(3, 'C'), C(2, 'A-')], { prior: { gpa: R('3.5'), credits: R(60) } }));
    expect(g.shown.toString()).toBe(R('3.22').toString());
    expect(g.cumulative).not.toBeNull();
    expect(g.cumulative!.credits.toString()).toBe('72');
    expect(g.cumulative!.priorQualityPoints.toString()).toBe('210');
    expect(g.cumulative!.qualityPoints.toString()).toBe(R('248.6').toString());
    expect(g.cumulative!.gpa.toString()).toBe(R('248.6').div(R(72)).toString());
    expect(g.cumulative!.shown.toString()).toBe(R('3.45').toString());
  });
  it('no prior credits: the cumulative is just this term', () => {
    const g = val(gpa([C(3, 'B')], { prior: { gpa: R(0), credits: R(0) } }));
    expect(g.cumulative!.gpa.toString()).toBe('3');
  });
  it('invalid prior values', () => {
    expect(code(gpa([C(3, 'B')], { prior: { gpa: R(-1), credits: R(10) } }))).toBe('prior');
    expect(code(gpa([C(3, 'B')], { prior: { gpa: R(11), credits: R(10) } }))).toBe('prior');
    expect(code(gpa([C(3, 'B')], { prior: { gpa: R(3), credits: R(-1) } }))).toBe('prior');
    expect(code(gpa([C(3, 'B')], { prior: { gpa: R(3), credits: R(2001) } }))).toBe('prior');
  });
});

describe('an edited letter table', () => {
  const table = [{ letter: 'A+', points: R('4.3') }, { letter: 'A', points: R('4.0') }, { letter: 'P', points: R(3) }];
  it('uses the table it is given', () => {
    expect(val(gpa([C(1, 'A+'), C(1, 'A')], { table })).gpa.toString()).toBe(R('4.15').toString());
    expect(code(gpa([C(1, 'B')], { table }))).toBe('unknown-grade@0');
  });
  it('validates a table', () => {
    expect(code(validateGradeTable(table))).toBe('ok');
    expect(code(validateGradeTable([]))).toBe('table');
    expect(code(validateGradeTable([{ letter: 'A', points: R(4) }, { letter: ' a ', points: R(3) }]))).toBe('table');
    expect(code(validateGradeTable([{ letter: '', points: R(4) }]))).toBe('table');
    expect(code(validateGradeTable([{ letter: 'A', points: R(-1) }]))).toBe('table');
    expect(code(validateGradeTable([{ letter: 'A', points: R(11) }]))).toBe('table');
    expect(code(gpa([C(1, 'A')], { table: [] }))).toBe('table');
  });
});

describe('GPA input errors', () => {
  it('no courses, or only zero credits, is no-credits (never a division by zero)', () => {
    expect(code(gpa([]))).toBe('no-credits');
    expect(code(gpa([C(0, 'A')]))).toBe('no-credits');
  });
  it('an unknown letter says which course', () => {
    expect(code(gpa([C(3, 'A'), C(3, 'E')]))).toBe('unknown-grade@1');
    expect(code(gpa([C(3, '')]))).toBe('unknown-grade@0');
  });
  it('bad credits and bad points say which course', () => {
    expect(code(gpa([C(3, 'A'), C(-1, 'B')]))).toBe('credits@1');
    expect(code(gpa([C(101, 'A')]))).toBe('credits@0');
    expect(code(gpa([C(3, R(-1))]))).toBe('points@0');
    expect(code(gpa([C(3, R(11))]))).toBe('points@0');
  });
  it('too many courses', () => {
    expect(code(gpa(Array.from({ length: MAX_COURSES + 1 }, () => C(1, 'A'))))).toBe('too-many');
    expect(code(gpa(Array.from({ length: MAX_COURSES }, () => C(1, 'A'))))).toBe('ok');
  });
  it('a negative bonus is a table error', () => {
    expect(code(gpa([C(1, 'A')], { weighted: true, bonus: { regular: R(0), honors: R(-1), ap: R(1) } }))).toBe('table');
  });
});
