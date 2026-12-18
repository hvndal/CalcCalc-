import { exampleIndexOf } from '../pending';
import { MONEY_TARGET, TASKS } from '../tasks';

// A Money task that is not one of the module's examples must name the Money mode it opens; otherwise it lands on Split.
describe('money tasks open the mode they name', () => {
  const moneyTasks = TASKS.filter((t) => t.module === 'money' && exampleIndexOf(t.exampleKey) === null);
  it('every such task has a target', () => {
    expect(moneyTasks.length).toBeGreaterThan(0);
    for (const t of moneyTasks) expect(MONEY_TARGET[t.id]).toBeDefined();
  });
  it('percent tasks open the percent mode with their kind', () => {
    expect(MONEY_TARGET['percent-of']).toEqual({ mode: 'percent', pct: 'of' });
    expect(MONEY_TARGET['what-percent']).toEqual({ mode: 'percent', pct: 'what' });
    expect(MONEY_TARGET['percent-change']).toEqual({ mode: 'percent', pct: 'change' });
    expect(MONEY_TARGET['add-percent']).toEqual({ mode: 'percent', pct: 'adjust' });
  });
});
