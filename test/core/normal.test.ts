import { describe, expect, it } from 'vitest';
import { normalQuantile } from '../../src/core/normal.js';

// Reference quantiles of the standard normal distribution, as tabulated in standard references
// such as Abramowitz and Stegun, Handbook of Mathematical Functions, table 26.5.
describe('normalQuantile', () => {
  it.each([
    [0.5, 0],
    [0.975, 1.959963985],
    [0.995, 2.575829304],
    [0.9, 1.281551566],
    [0.01, -2.326347874],
    [0.999, 3.090232306],
  ])('returns the %s quantile', (p, z) => {
    expect(normalQuantile(p)).toBeCloseTo(z, 7);
  });

  it('is symmetric around 0.5', () => {
    expect(normalQuantile(0.2)).toBeCloseTo(-normalQuantile(0.8), 9);
  });

  it.each([0, 1, -0.1, 1.5, Number.NaN])('rejects p = %s', (p) => {
    expect(() => normalQuantile(p)).toThrow(RangeError);
  });
});
