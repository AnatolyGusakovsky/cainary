import { normalQuantile } from './normal.js';
import { assertCounts, assertInteger, assertOpenUnit } from './validate.js';

/** A two-sided confidence interval for a proportion. */
export interface ConfidenceInterval {
  /** The confidence level, for example 0.95. */
  readonly confidence: number;
  /** Lower bound, between 0 and 1. */
  readonly lower: number;
  /** Upper bound, between 0 and 1. */
  readonly upper: number;
}

/**
 * Share of runs that passed.
 *
 * @param passes - Number of runs that passed.
 * @param runs - Number of scored runs. Errored runs should be excluded.
 * @returns The pass rate between 0 and 1, or `undefined` when there are no runs.
 */
export function passRate(passes: number, runs: number): number | undefined {
  assertCounts(passes, runs);
  return runs === 0 ? undefined : passes / runs;
}

/**
 * Wilson score interval for a pass rate.
 *
 * It stays accurate at the small sample sizes and extreme pass rates typical of AI tests,
 * where the simple normal ("Wald") interval does not. See Brown, Cai and DasGupta (2001),
 * "Interval Estimation for a Binomial Proportion", Statistical Science 16(2).
 *
 * @param passes - Number of runs that passed.
 * @param runs - Number of scored runs.
 * @param confidence - Two-sided confidence level, 0.95 by default.
 * @returns The interval, or `undefined` when there are no runs.
 */
export function wilsonInterval(
  passes: number,
  runs: number,
  confidence = 0.95,
): ConfidenceInterval | undefined {
  assertCounts(passes, runs);
  assertOpenUnit('confidence', confidence);
  if (runs === 0) {
    return undefined;
  }

  const z = normalQuantile(1 - (1 - confidence) / 2);
  const z2 = z * z;
  const p = passes / runs;
  const denominator = 1 + z2 / runs;
  const centre = (p + z2 / (2 * runs)) / denominator;
  const margin = (z / denominator) * Math.sqrt((p * (1 - p)) / runs + z2 / (4 * runs * runs));

  return {
    confidence,
    // The bounds are exactly 0 or 1 at the extremes; clamp floating-point drift.
    lower: passes === 0 ? 0 : Math.max(0, centre - margin),
    upper: passes === runs ? 1 : Math.min(1, centre + margin),
  };
}

/**
 * Unbiased estimate of pass^k: the probability that k independent runs all pass.
 *
 * With c passes out of n runs the estimate is C(c, k) / C(n, k). See Yao et al. (2024),
 * "τ-bench: A Benchmark for Tool-Agent-User Interaction in Real-World Domains", arXiv:2406.12045.
 *
 * @param passes - Number of runs that passed (c).
 * @param runs - Number of scored runs (n).
 * @param k - Number of consecutive runs that must all pass, from 1 to `runs`.
 * @returns The estimate between 0 and 1.
 */
export function passHatK(passes: number, runs: number, k: number): number {
  assertCounts(passes, runs);
  assertInteger('k', k, 1);
  if (k > runs) {
    throw new RangeError(`k (${String(k)}) cannot exceed runs (${String(runs)})`);
  }

  let estimate = 1;
  for (let i = 0; i < k; i++) {
    estimate *= (passes - i) / (runs - i);
    if (estimate <= 0) {
      return 0;
    }
  }
  return estimate;
}
