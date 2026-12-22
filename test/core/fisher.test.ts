import { describe, expect, it } from 'vitest';
import { fisherExactDrop } from '../../src/core/fisher.js';

describe('fisherExactDrop', () => {
  it("matches Fisher's lady-tasting-tea example (one-sided p = 17/70)", () => {
    // Fisher (1935), The Design of Experiments: 3 of 4 versus 1 of 4.
    expect(fisherExactDrop({ passes: 3, runs: 4 }, { passes: 1, runs: 4 })).toBeCloseTo(
      17 / 70,
      12,
    );
  });

  // Reference values computed independently with exact binomial coefficients
  // (Python's math.comb), summing the lower tail of the hypergeometric distribution.
  it.each([
    [10, 10, 7, 10, 0.10526315789473684],
    [19, 20, 14, 20, 0.04573804573804574],
    [9, 10, 8, 10, 0.5],
  ])('baseline %s/%s versus current %s/%s gives p = %s', (bp, bn, cp, cn, expected) => {
    expect(fisherExactDrop({ passes: bp, runs: bn }, { passes: cp, runs: cn })).toBeCloseTo(
      expected,
      12,
    );
  });

  it('gives p = 1 when the current results are better', () => {
    expect(fisherExactDrop({ passes: 2, runs: 10 }, { passes: 10, runs: 10 })).toBeCloseTo(1, 12);
  });

  it('gives p = 1 when either side has no runs', () => {
    expect(fisherExactDrop({ passes: 0, runs: 0 }, { passes: 1, runs: 5 })).toBe(1);
    expect(fisherExactDrop({ passes: 3, runs: 5 }, { passes: 0, runs: 0 })).toBe(1);
  });

  it('stays accurate for large counts', () => {
    const p = fisherExactDrop({ passes: 900, runs: 1000 }, { passes: 850, runs: 1000 });
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(0.001);
  });

  it('rejects invalid counts', () => {
    expect(() => fisherExactDrop({ passes: 6, runs: 5 }, { passes: 1, runs: 5 })).toThrow(
      RangeError,
    );
  });
});
