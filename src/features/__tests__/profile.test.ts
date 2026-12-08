import { MODULES, type ModuleId } from '../../modules/registry';
import { TASKS, availableTasks } from '../../modules/tasks';
import { calmTasks, defaultSpace, homeTools, isAnswered, spaceOf, trackOf, FEATURED_MAX, LEVELS, PURPOSES, SPACES, WHO, type Profile } from '../profile';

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

describe('spaces', () => {
  it('everyday answers open on everyday; school, college and teaching open on study', () => {
    expect(defaultSpace(p({}))).toBe('everyday');
    expect(defaultSpace(p({ level: 'adult', purposes: ['everyday'] }))).toBe('everyday');
    expect(defaultSpace(p({ purposes: ['homework'] }))).toBe('study');
    expect(defaultSpace(p({ level: 'college', purposes: ['college'] }))).toBe('study');
    expect(defaultSpace(p({ who: 'students' }))).toBe('study');
  });
  it('a space the person switched to wins over the answers', () => {
    expect(spaceOf(p({ purposes: ['college'] }), 'everyday')).toBe('everyday');
    expect(spaceOf(p({}), 'study')).toBe('study');
    expect(spaceOf(p({ purposes: ['college'] }), null)).toBe('study');
  });
});

describe('homeTools', () => {
  it('never repeats a tool and only names tools from the pool, in every space', () => {
    for (const space of SPACES) for (const who of [null, ...WHO]) for (const level of [null, ...LEVELS]) for (const purpose of PURPOSES) {
      for (const pool of [ALL, TODAY]) {
        const out = homeTools(space, p({ who, level, purposes: [purpose] }), pool);
        expect(out.length).toBeGreaterThan(0);
        expect(new Set(out).size).toBe(out.length);
        for (const id of out) expect(pool).toContain(id);
      }
    }
  });
  it('everyday shows four tiles, led by the calculator', () => {
    expect(homeTools('everyday', p({}), TODAY)).toEqual(['calculator', 'cooking', 'money', 'build']);
    expect(homeTools('everyday', p({ purposes: ['college'] }), ALL)).toHaveLength(FEATURED_MAX);
  });
  it('study lists every course there is, logic and calculus first for college', () => {
    expect(homeTools('study', p({ level: 'college', purposes: ['college'] }), ALL).slice(0, 3)).toEqual(['discrete', 'calc101', 'calc102']);
    expect(homeTools('study', p({ who: 'students' }), ALL)[0]).toBe('school');
    expect(homeTools('study', p({}), ALL).length).toBeGreaterThan(FEATURED_MAX);
  });
  it('the two spaces lead with different tools today', () => {
    expect(homeTools('study', p({}), TODAY)[0]).not.toBe(homeTools('everyday', p({}), TODAY)[0]);
  });
});

describe('calm tasks', () => {
  const ids = TASKS.map((t) => t.id);
  it('only names tasks that exist', () => {
    for (const purpose of PURPOSES) for (const id of calmTasks(p({ purposes: [purpose] }), ids)) expect(ids).toContain(id);
  });
  it('gives four rows from what is available today, whatever the answers', () => {
    const today = availableTasks().map((t) => t.id);
    for (const space of SPACES) for (const who of [null, ...WHO]) for (const purpose of PURPOSES) {
      const out = calmTasks(p({ who, purposes: [purpose] }), today, space);
      expect(out).toHaveLength(FEATURED_MAX);
      expect(new Set(out).size).toBe(FEATURED_MAX);
      for (const id of out) expect(today).toContain(id);
    }
  });
  it('the rows differ between the two spaces', () => {
    const today = availableTasks().map((t) => t.id);
    expect(calmTasks(p({}), today, 'study')).not.toEqual(calmTasks(p({}), today, 'everyday'));
    expect(calmTasks(p({}), today, 'everyday')[0]).toBe('order-of-operations');
    expect(calmTasks(p({}), today, 'study')[0]).toBe('fraction-steps');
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
const _typecheck: ModuleId[] = homeTools('everyday', p({}), TODAY);
void _typecheck;
