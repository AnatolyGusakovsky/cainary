import { describe, expect, it } from 'vitest';
import { passHatK, passRate, wilsonInterval } from '../../src/core/proportion.js';

describe('passRate', () => {
  it('divides passes by runs', () => {
    expect(passRate(8, 10)).toBe(0.8);
  });

  it('is undefined when there are no runs', () => {
    expect(passRate(0, 0)).toBeUndefined();
  });

  it.each([
    [-1, 5],
    [6, 5],
    [1.5, 5],
    [1, -1],
  ])('rejects passes = %s, runs = %s', (passes, runs) => {
    expect(() => passRate(passes, runs)).toThrow(RangeError);
  });
});

// Reference values: Newcombe (1998), "Two-sided confidence intervals for the single proportion:
// comparison of seven methods", Statistics in Medicine 17, 857-872, table II, method 3 (Wilson
// score interval without continuity correction), 95% confidence.
describe('wilsonInterval', () => {
  it.each([
    [81, 263, 0.2553, 0.3662],
    [15, 148, 0.0624, 0.1605],
    [0, 20, 0, 0.1611],
    [1, 29, 0.0061, 0.1718],
  ])('matches Newcombe for %s/%s', (passes, runs, lower, upper) => {
    const interval = wilsonInterval(passes, runs);
    expect(interval?.lower).toBeCloseTo(lower, 4);
    expect(interval?.upper).toBeCloseTo(upper, 4);
    expect(interval?.confidence).toBe(0.95);
  });

  it('returns exactly 1 as the upper bound when every run passed', () => {
    expect(wilsonInterval(10, 10)?.upper).toBe(1);
  });

  it('is wider at a higher confidence level', () => {
    const at95 = wilsonInterval(7, 10, 0.95);
    const at99 = wilsonInterval(7, 10, 0.99);
    expect(at99?.lower).toBeLessThan(at95?.lower ?? 0);
    expect(at99?.upper).toBeGreaterThan(at95?.upper ?? 1);
  });

  it('is undefined when there are no runs', () => {
    expect(wilsonInterval(0, 0)).toBeUndefined();
  });

  it.each([0, 1, 1.2])('rejects confidence = %s', (confidence) => {
    expect(() => wilsonInterval(1, 2, confidence)).toThrow(RangeError);
  });
});

describe('passHatK', () => {
  it('equals the pass rate for k = 1', () => {
    expect(passHatK(6, 8, 1)).toBeCloseTo(0.75, 12);
  });

  it('equals C(c, k) / C(n, k)', () => {
    // C(6, 2) / C(8, 2) = 15 / 28
    expect(passHatK(6, 8, 2)).toBeCloseTo(15 / 28, 12);
    // C(9, 5) / C(10, 5) = 126 / 252
    expect(passHatK(9, 10, 5)).toBeCloseTo(0.5, 12);
  });

  it('is 0 when fewer runs passed than k', () => {
    expect(passHatK(2, 10, 3)).toBe(0);
  });

  it('is 1 when every run passed', () => {
    expect(passHatK(10, 10, 10)).toBe(1);
  });

  it.each([
    [5, 10, 0],
    [5, 10, 11],
    [5, 10, 2.5],
  ])('rejects passes = %s, runs = %s, k = %s', (passes, runs, k) => {
    expect(() => passHatK(passes, runs, k)).toThrow(RangeError);
  });
});
