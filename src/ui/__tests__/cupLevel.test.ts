import { CUP_ROW_MAX, cupPlan } from '../cupLevel';

describe('cupPlan', () => {
  it('fills a cup to the fraction', () => {
    expect(cupPlan(0.5, 'cup')).toEqual({ kind: 'cup', levels: [0.5] });
    expect(cupPlan(1, 'cup')).toEqual({ kind: 'cup', levels: [1] });
    expect(cupPlan(0.25, 'cup')?.levels).toEqual([0.25]);
  });

  it('draws whole cups and the part left over', () => {
    expect(cupPlan(1.5, 'cup')?.levels).toEqual([1, 0.5]);
    expect(cupPlan(2, 'cup')?.levels).toEqual([1, 1]);
    expect(cupPlan(2.25, 'cup')?.levels).toEqual([1, 1, 0.25]);
  });

  it('draws spoons for tablespoons and teaspoons', () => {
    expect(cupPlan(2, 'tbsp')).toEqual({ kind: 'spoon', levels: [1, 1] });
    expect(cupPlan(0.75, 'tsp')).toEqual({ kind: 'spoon', levels: [0.75] });
  });

  it('draws nothing for other units, no amount, zero, negative or too many', () => {
    expect(cupPlan(1, 'g')).toBeNull();
    expect(cupPlan(1, 'ml')).toBeNull();
    expect(cupPlan(1, null)).toBeNull();
    expect(cupPlan(null, 'cup')).toBeNull();
    expect(cupPlan(0, 'cup')).toBeNull();
    expect(cupPlan(-1, 'cup')).toBeNull();
    expect(cupPlan(NaN, 'cup')).toBeNull();
    expect(cupPlan(CUP_ROW_MAX + 0.5, 'cup')).toBeNull();
    expect(cupPlan(CUP_ROW_MAX, 'cup')?.levels).toHaveLength(CUP_ROW_MAX);
  });

  it('does not draw an empty extra cup for a float that is just above a whole number', () => {
    expect(cupPlan(2 + 1e-12, 'cup')?.levels).toEqual([1, 1]);
  });
});
