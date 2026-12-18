/**
 * What the three "?" examples fill in, in the order of modules.loans.ex1..3 in the locale file:
 *   1  a 20000 loan at 7% for 5 years
 *   2  a 400000 home, 20% down, 6.5%, 30 years
 *   3  rent 2200 a month or buy a 400000 home (every other assumption at its default)
 */
export type Mode = 'loan' | 'mortgage' | 'rentbuy';

export interface LoanSeed { amount: string; rate: string; term: string; unit: 'years' | 'months' }
export interface MortgageSeed { price: string; down: string; downKind: 'percent' | 'amount'; rate: string; years: string }
export interface RentBuySeed { homePrice: string; monthlyRent: string }

export type Seed =
  | { mode: 'loan'; seed: LoanSeed }
  | { mode: 'mortgage'; seed: MortgageSeed }
  | { mode: 'rentbuy'; seed: RentBuySeed };

export const EXAMPLES: readonly Seed[] = [
  { mode: 'loan', seed: { amount: '20000', rate: '7', term: '5', unit: 'years' } },
  { mode: 'mortgage', seed: { price: '400000', down: '20', downKind: 'percent', rate: '6.5', years: '30' } },
  { mode: 'rentbuy', seed: { homePrice: '400000', monthlyRent: '2200' } },
];
