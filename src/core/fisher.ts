import { assertCounts } from './validate.js';

const logFactorials: number[] = [0];

function logFactorial(n: number): number {
  for (let i = logFactorials.length; i <= n; i++) {
    logFactorials.push((logFactorials[i - 1] ?? 0) + Math.log(i));
  }
  return logFactorials[n] ?? 0;
}

function logChoose(n: number, k: number): number {
  return logFactorial(n) - logFactorial(k) - logFactorial(n - k);
}

/** Pass and run counts for one set of repeated results. */
export interface Counts {
  /** Runs that passed. */
  readonly passes: number;
  /** Scored runs, excluding errored ones. */
  readonly runs: number;
}

/**
 * One-sided Fisher's exact test for a drop in pass rate.
 *
 * Tests whether `current` passes less often than `baseline`. Conditioning on the total number
 * of passes, the current pass count follows a hypergeometric distribution under the null
 * hypothesis of equal pass rates, and the p-value is the probability of seeing as few current
 * passes as observed, or fewer. The test is exact, so it stays valid at very small counts.
 *
 * @param baseline - Counts from the baseline run.
 * @param current - Counts from the current run.
 * @returns The one-sided p-value between 0 and 1. Small values mean the drop is unlikely to be
 *   chance alone. Returns 1 when either side has no runs.
 */
export function fisherExactDrop(baseline: Counts, current: Counts): number {
  assertCounts(baseline.passes, baseline.runs);
  assertCounts(current.passes, current.runs);
  if (baseline.runs === 0 || current.runs === 0) {
    return 1;
  }

  const total = baseline.runs + current.runs;
  const totalPasses = baseline.passes + current.passes;
  const minPasses = Math.max(0, current.runs - (total - totalPasses));
  const logDenominator = logChoose(total, current.runs);

  let p = 0;
  for (let x = minPasses; x <= current.passes; x++) {
    p += Math.exp(
      logChoose(totalPasses, x) + logChoose(total - totalPasses, current.runs - x) - logDenominator,
    );
  }
  // Rounding can push the sum a hair above 1.
  return Math.min(1, p);
}
