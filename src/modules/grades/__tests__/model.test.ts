import { Rat } from '../../../engine/rat';
import { formatRatDecimal } from '../../../engine/format';
import { resolveNumberSyntax } from '../../../engine/numberSyntax';
import { buildGpa, defaultScale, emptyRow, gpaSums, readScale, type PriorState, type RowState, type ScaleState } from '../model';

const row = (id: number, grade: string, credits: string, level: RowState['level'] = 'regular'): RowState => ({ id, grade, credits, level });
const NO_PRIOR: PriorState = { on: false, gpa: '', credits: '' };
const TERM: RowState[] = [row(1, 'A', '3'), row(2, 'B+', '4'), row(3, 'C', '3'), row(4, 'A-', '2')];
const names = { course: (n: number, g: string) => `${n}. ${g}`, quality: 'quality', credits: 'credits', gpa: 'gpa', prior: 'prior', cumulative: 'cumulative' };

const ok = (b: ReturnType<typeof buildGpa>) => {
  if (b.kind !== 'ok') throw new Error(`expected a GPA, got ${JSON.stringify(b)}`);
  return b;
};

describe('defaultScale', () => {
  it('writes the points as the table does, one decimal', () => {
    const s = defaultScale();
    expect(s.points).toEqual(['4.0', '4.0', '3.7', '3.3', '3.0', '2.7', '2.3', '2.0', '1.7', '1.3', '1.0', '0.7', '0.0']);
    expect([s.honors, s.ap]).toEqual(['0.5', '1.0']);
  });
});

describe('buildGpa', () => {
  it('A 3, B+ 4, C 3, A- 2 is 38.6 / 12 = 3.22', () => {
    const b = ok(buildGpa(TERM, defaultScale(), { weighted: false, prior: NO_PRIOR }));
    expect(b.result.qualityPoints.eq(Rat.of('38.6'))).toBe(true);
    expect(b.result.credits.eq(Rat.of(12))).toBe(true);
    expect(formatRatDecimal(b.result.shown, 2)).toBe('3.22');
  });
  it('weighted, with an AP A and an honors B+, is 43.6 / 12 = 3.63', () => {
    const rows = [row(1, 'A', '3', 'ap'), row(2, 'B+', '4', 'honors'), row(3, 'C', '3'), row(4, 'A-', '2')];
    const b = ok(buildGpa(rows, defaultScale(), { weighted: true, prior: NO_PRIOR }));
    expect(b.result.qualityPoints.eq(Rat.of('43.6'))).toBe(true);
    expect(formatRatDecimal(b.result.shown, 2)).toBe('3.63');
    // the same rows unweighted ignore the levels
    expect(formatRatDecimal(ok(buildGpa(rows, defaultScale(), { weighted: false, prior: NO_PRIOR })).result.shown, 2)).toBe('3.22');
  });
  it('3.50 over 60 credits plus this term is 248.6 / 72 = 3.45', () => {
    const b = ok(buildGpa(TERM, defaultScale(), { weighted: false, prior: { on: true, gpa: '3.50', credits: '60' } }));
    const c = b.result.cumulative!;
    expect(c.qualityPoints.eq(Rat.of('248.6'))).toBe(true);
    expect(c.credits.eq(Rat.of(72))).toBe(true);
    expect(formatRatDecimal(c.shown, 2)).toBe('3.45');
  });
  it('leaves blank rows out and remembers which row each course came from', () => {
    const rows = [row(1, 'A', '3'), emptyRow(2), row(3, 'B', '3')];
    const b = ok(buildGpa(rows, defaultScale(), { weighted: false, prior: NO_PRIOR }));
    expect(b.rowOf).toEqual([0, 2]);
    expect(formatRatDecimal(b.result.shown, 2)).toBe('3.50');
  });
  it('is empty until something is typed', () => {
    expect(buildGpa([emptyRow(1), emptyRow(2)], defaultScale(), { weighted: false, prior: NO_PRIOR })).toEqual({ kind: 'empty' });
  });
  it('accepts the grade as points, and reads letters in any case', () => {
    const b = ok(buildGpa([row(1, 'b+', '3'), row(2, '3.5', '3')], defaultScale(), { weighted: false, prior: NO_PRIOR }));
    expect(b.result.gpa.eq(Rat.of('3.4'))).toBe(true);
  });
  it('points to the course row that is wrong', () => {
    const rows = [row(1, 'A', '3'), row(2, 'Q', '3'), row(3, 'B', 'x')];
    expect(buildGpa(rows, defaultScale(), { weighted: false, prior: NO_PRIOR })).toEqual({
      kind: 'problem', problem: { where: 'course', index: 1, field: 'grade', code: 'unknownGrade', grade: 'Q' },
    });
    expect(buildGpa([row(1, 'A', '3'), row(2, 'B', 'x')], defaultScale(), { weighted: false, prior: NO_PRIOR })).toEqual({
      kind: 'problem', problem: { where: 'course', index: 1, field: 'credits', code: 'credits', grade: 'B' },
    });
    expect(buildGpa([row(1, '', '3')], defaultScale(), { weighted: false, prior: NO_PRIOR })).toMatchObject({ problem: { index: 0, field: 'grade', code: 'missingGrade' } });
    expect(buildGpa([row(1, 'A', '')], defaultScale(), { weighted: false, prior: NO_PRIOR })).toMatchObject({ problem: { index: 0, field: 'credits', code: 'missingCredits' } });
  });
  it('credits of 0 leave nothing to average', () => {
    expect(buildGpa([row(1, 'A', '0')], defaultScale(), { weighted: false, prior: NO_PRIOR })).toEqual({ kind: 'problem', problem: { where: 'noCredits' } });
  });
  it('a prior GPA that is not a number or above 10 is the prior problem, and names the GPA field', () => {
    const prior = (gpa: string, credits: string) => buildGpa(TERM, defaultScale(), { weighted: false, prior: { on: true, gpa, credits } });
    expect(prior('', '60')).toEqual({ kind: 'problem', problem: { where: 'prior', fields: ['gpa'] } });
    expect(prior('11', '60')).toEqual({ kind: 'problem', problem: { where: 'prior', fields: ['gpa'] } });
    expect(prior('-1', '60')).toEqual({ kind: 'problem', problem: { where: 'prior', fields: ['gpa'] } });
  });
  it('a prior credit count that is missing or above the limit is flagged, field by field', () => {
    const prior = (gpa: string, credits: string) => buildGpa(TERM, defaultScale(), { weighted: false, prior: { on: true, gpa, credits } });
    expect(prior('3', '')).toEqual({ kind: 'problem', problem: { where: 'prior', fields: ['credits'] } });
    expect(prior('3', '2001')).toEqual({ kind: 'problem', problem: { where: 'prior', fields: ['credits'] } });
    expect(prior('', '2001')).toEqual({ kind: 'problem', problem: { where: 'prior', fields: ['gpa', 'credits'] } });
  });
  it('an edited scale changes the answer: A+ worth 4.3', () => {
    const scale: ScaleState = { ...defaultScale(), points: ['4.3', ...defaultScale().points.slice(1)] };
    const b = ok(buildGpa([row(1, 'A+', '3'), row(2, 'B', '3')], scale, { weighted: false, prior: NO_PRIOR }));
    expect(b.result.gpa.eq(Rat.of('3.65'))).toBe(true);
  });
  it('a bad scale row is named, with its letter', () => {
    const scale = defaultScale();
    scale.points[4] = 'x';
    expect(buildGpa(TERM, scale, { weighted: false, prior: NO_PRIOR })).toEqual({ kind: 'problem', problem: { where: 'scale', index: 4, letter: 'B' } });
    const tooHigh = defaultScale();
    tooHigh.points[0] = '11';
    expect(readScale(tooHigh)).toEqual({ ok: false, problem: { where: 'scale', index: 0, letter: 'A+' } });
  });
  it('a bad bonus is named', () => {
    const scale = { ...defaultScale(), ap: '' };
    expect(buildGpa(TERM, scale, { weighted: true, prior: NO_PRIOR })).toEqual({ kind: 'problem', problem: { where: 'bonus', index: 1 } });
  });
  it('a bad bonus left over from a weighted GPA does not block an unweighted one (its fields are hidden then)', () => {
    const scale = { ...defaultScale(), honors: 'x', ap: '11' };
    const b = ok(buildGpa(TERM, scale, { weighted: false, prior: NO_PRIOR }));
    expect(formatRatDecimal(b.result.shown, 2)).toBe('3.22');
    expect(b.result.rows.every((r) => r.bonus.sign() === 0)).toBe(true);
    expect(buildGpa(TERM, scale, { weighted: true, prior: NO_PRIOR })).toEqual({ kind: 'problem', problem: { where: 'bonus', index: 0 } });
  });
  it('reads a decimal comma with the language\'s syntax', () => {
    const de = resolveNumberSyntax('de');
    const scale = { ...defaultScale(), points: defaultScale().points.map((p) => p.replace('.', ',')) };
    const b = ok(buildGpa([row(1, 'B+', '3,5')], scale, { weighted: false, prior: NO_PRIOR }, de));
    expect(b.result.credits.eq(Rat.of('3.5'))).toBe(true);
  });
});

describe('gpaSums', () => {
  it('prints each course, the totals and the division', () => {
    const b = ok(buildGpa(TERM, defaultScale(), { weighted: false, prior: NO_PRIOR }));
    expect(gpaSums(b.result, b.rowOf, names).map((x) => x.sum)).toEqual([
      '3 × 4 = 12',
      '4 × 3.3 = 13.2',
      '3 × 2 = 6',
      '2 × 3.7 = 7.4',
      '12 + 13.2 + 6 + 7.4 = 38.6',
      '3 + 4 + 3 + 2 = 12',
      '38.6 ÷ 12 → ≈ 3.22',
    ]);
  });
  it('shows the bonus on a weighted course, and the cumulative step', () => {
    const rows = [row(1, 'A', '3', 'ap'), row(2, 'B', '3')];
    const b = ok(buildGpa(rows, defaultScale(), { weighted: true, prior: { on: true, gpa: '3.5', credits: '60' } }));
    const sums = gpaSums(b.result, b.rowOf, names);
    expect(sums[0]).toEqual({ name: '1. A', sum: '3 × (4 + 1) = 15' });
    expect(sums[1]).toEqual({ name: '2. B', sum: '3 × 3 = 9' });
    expect(sums.at(-2)!.sum).toBe('3.5 × 60 = 210');
    expect(sums.at(-1)!.sum).toBe('(210 + 24) ÷ (60 + 6) = 234 ÷ 66 → ≈ 3.55');
  });
  it('numbers a course by its row, not by its place among the filled rows', () => {
    const rows = [emptyRow(1), row(2, 'A', '3')];
    const b = ok(buildGpa(rows, defaultScale(), { weighted: false, prior: NO_PRIOR }));
    expect(gpaSums(b.result, b.rowOf, names)[0].name).toBe('2. A');
  });
});
