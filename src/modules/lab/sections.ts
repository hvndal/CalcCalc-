/** The eight workbenches of the Lab, and where its three "?" examples (and Home tasks) land. */
export const SECTIONS = ['calculus', 'functions', 'primes', 'digits', 'matrix', 'numbers', 'powers', 'counting'] as const;
export type Section = (typeof SECTIONS)[number];

export const isSection = (v: unknown): v is Section => typeof v === 'string' && (SECTIONS as readonly string[]).includes(v);

/** modules.lab.ex1..ex3, in order: the polynomial derivative, the factors of 360, the decimals of π. */
export const EXAMPLE_SECTIONS: readonly [Section, Section, Section] = ['calculus', 'primes', 'digits'];

/** The number example two asks to factor (with Pro the section otherwise starts on a longer one). */
export const EXAMPLE_PRIME = '360';

/** How many modes a card does not name ("+5"). */
export const MORE_MODES: Partial<Record<Section, number>> = { functions: 5, numbers: 2, powers: 2, counting: 3 };
