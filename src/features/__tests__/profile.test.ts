import { MODULES, type ModuleId } from '../../modules/registry';
import { TASKS, availableTasks } from '../../modules/tasks';
import { calmTasks, featured, isAnswered, trackOf, FEATURED_MAX, LEVELS, PURPOSES, WHO, type Profile } from '../profile';

const ALL = MODULES.map((m) => m.id);
const TODAY = MODULES.filter((m) => m.available).map((m) => m.id);
const p = (x: Partial<Profile>): Profile => ({ who: null, level: null, purposes: [], ...x });

describe('trackOf', () => {
  it('teaching wins, then college, then school, else everyday', () => {
    expect(trackOf(p({ who: 'students' }))).toBe('homeschool');
    expect(trackOf(p({ purposes: ['teaching', 'college'] }))).toBe('homeschool');
    expect(trackOf(p({ who: 'me', level: 'college', purposes: ['college'] }))).toBe('college');
    expect(trackOf(p({ level: 'college' }))).toBe('college');
    expect(trackOf(p({ level: 'college', purposes: ['everyday'] }))).toBe('everyday');
    expect(trackOf(p({ who: 'child', level: 'primary' }))).toBe('school');
    expect(trackOf(p({ purposes: ['homework'] }))).toBe('school');
    expect(trackOf(p({ level: 'adult', purposes: ['everyday'] }))).toBe('everyday');
    expect(trackOf(p({}))).toBe('everyday');
  });
});

describe('featured', () => {
  it('shows at most four tools, all of them available, no repeats', () => {
    for (const who of [null, ...WHO]) for (const level of [null, ...LEVELS]) for (const purpose of PURPOSES) {
      for (const pool of [ALL, TODAY]) {
        const out = featured(p({ who, level, purposes: [purpose] }), pool);
        expect(out.length).toBeLessThanOrEqual(FEATURED_MAX);
        expect(out.length).toBeGreaterThan(0);
        expect(new Set(out).size).toBe(out.length);
        for (const id of out) expect(pool).toContain(id);
      }
    }
  });
  it('college leads with logic and calculus once they exist', () => {
    expect(featured(p({ level: 'college', purposes: ['college'] }), ALL)).toEqual(['discrete', 'calc101', 'calc102', 'calculator']);
  });
  it('college today falls back to what is built', () => {
    const out = featured(p({ level: 'college', purposes: ['college'] }), TODAY);
    expect(out[0]).toBe('calculator');
    expect(out).toContain('lab');
    expect(out).toHaveLength(FEATURED_MAX); // topped up with everyday tools
  });
  it('homeschool leads with fractions with steps', () => {
    expect(featured(p({ who: 'students' }), ALL)).toEqual(['school', 'fractions', 'calculator', 'money']);
  });
  it('a second purpose keeps one of its tools on the first screen', () => {
    expect(featured(p({ level: 'college', purposes: ['college', 'everyday'] }), ALL)).toContain('cooking');
    expect(featured(p({ who: 'child', purposes: ['homework', 'college'] }), ALL)).toContain('discrete');
  });
});

describe('calm tasks', () => {
  const ids = TASKS.map((t) => t.id);
  it('only names tasks that exist', () => {
    for (const purpose of PURPOSES) for (const id of calmTasks(p({ purposes: [purpose] }), ids)) expect(ids).toContain(id);
  });
  it('gives four rows from what is available today, whatever the answers', () => {
    const today = availableTasks().map((t) => t.id);
    for (const who of [null, ...WHO]) for (const purpose of PURPOSES) {
      const out = calmTasks(p({ who, purposes: [purpose] }), today);
      expect(out).toHaveLength(FEATURED_MAX);
      for (const id of out) expect(today).toContain(id);
    }
  });
  it('college starts with checking an argument once logic exists', () => {
    expect(calmTasks(p({ purposes: ['college'] }), ids)[0]).toBe('check-argument');
  });
});

describe('isAnswered', () => {
  it('is false until something is chosen', () => {
    expect(isAnswered(p({}))).toBe(false);
    expect(isAnswered(p({ level: 'adult' }))).toBe(true);
  });
});

// keeps the unused-import lint quiet and documents the id type the helpers return
const _typecheck: ModuleId[] = featured(p({}), TODAY);
void _typecheck;
