import { fisherExactDrop } from './fisher.js';
import type { Counts } from './fisher.js';
import { passRate, wilsonInterval } from './proportion.js';
import type { ConfidenceInterval } from './proportion.js';
import { assertCounts, assertInteger, assertOpenUnit } from './validate.js';

/** Results of running one check several times. */
export interface RunResults extends Counts {
  /** Runs that errored (for example a timeout) and were excluded from `runs`. */
  readonly errors: number;
}

/** Options for {@link evaluate}. */
export interface EvaluateOptions {
  /** Minimum pass rate, strictly between 0 and 1 or exactly 1, for example 0.8. */
  readonly threshold: number;
  /**
   * When true, the lower bound of the confidence interval must meet the threshold, not just the
   * observed pass rate. Use it when a false pass is costly. Defaults to false.
   */
  readonly strict?: boolean;
  /** Confidence level for the interval, 0.95 by default. */
  readonly confidence?: number;
  /** Significance level for the regression test, 0.05 by default. */
  readonly alpha?: number;
  /**
   * Baseline counts for this check, if one has been recorded. `undefined` is accepted so that a
   * lookup such as `baseline.tests[id]` can be passed directly.
   */
  readonly baseline?: Counts | undefined;
}

/** How the current results compare with the baseline. */
export type Trend = 'regressed' | 'noise' | 'steady' | 'no-baseline';

/** The outcome of {@link evaluate}. */
export interface Verdict {
  /** Whether the check meets its threshold. */
  readonly status: 'pass' | 'fail';
  /** True when some runs passed and some failed. */
  readonly flaky: boolean;
  /** Comparison with the baseline. */
  readonly trend: Trend;
  /** Observed pass rate, or undefined when every run errored. */
  readonly passRate: number | undefined;
  /** Confidence interval for the pass rate, or undefined when every run errored. */
  readonly interval: ConfidenceInterval | undefined;
  /** One-sided p-value for a drop against the baseline, when there is a baseline and a drop. */
  readonly pValue: number | undefined;
  /** A one-line, plain-language explanation for reports. */
  readonly reason: string;
}

/** Formats a p-value for reports: three decimals, or "p < 0.001" when smaller. */
export function formatPValue(p: number): string {
  return p < 0.001 ? 'p < 0.001' : `p = ${p.toFixed(3)}`;
}

function percent(value: number): string {
  return `${(value * 100).toFixed(0)}%`;
}

/**
 * Turns repeated results into a verdict: pass or fail against a threshold, whether the check is
 * flaky, and whether it has regressed against a baseline. The rules are described in
 * docs/adr/0003-statistical-methods.md.
 */
export function evaluate(results: RunResults, options: EvaluateOptions): Verdict {
  const { passes, runs, errors } = results;
  assertCounts(passes, runs);
  assertInteger('errors', errors, 0);
  const { threshold, strict = false, confidence = 0.95, alpha = 0.05, baseline } = options;
  if (threshold !== 1) {
    assertOpenUnit('threshold', threshold);
  }
  assertOpenUnit('alpha', alpha);

  const rate = passRate(passes, runs);
  const interval = wilsonInterval(passes, runs, confidence);
  const errorNote =
    errors > 0 ? ` (${String(errors)} errored run${errors === 1 ? '' : 's'} excluded)` : '';

  if (rate === undefined || interval === undefined) {
    return {
      status: 'fail',
      flaky: false,
      trend: 'no-baseline',
      passRate: undefined,
      interval: undefined,
      pValue: undefined,
      reason: `No scored runs${errorNote}.`,
    };
  }

  const measured = strict ? interval.lower : rate;
  const status = measured >= threshold ? 'pass' : 'fail';
  const flaky = passes > 0 && passes < runs;

  let trend: Trend = 'no-baseline';
  let pValue: number | undefined;
  if (baseline !== undefined && baseline.runs > 0) {
    assertCounts(baseline.passes, baseline.runs);
    const baselineRate = baseline.passes / baseline.runs;
    if (rate < baselineRate) {
      pValue = fisherExactDrop(baseline, { passes, runs });
      trend = pValue < alpha ? 'regressed' : 'noise';
    } else {
      trend = 'steady';
    }
  }

  const range = `${percent(interval.lower)}–${percent(interval.upper)}`;
  const parts = [
    `${String(passes)}/${String(runs)} passed (${percent(rate)}, ${percent(confidence)} CI ${range})${errorNote}`,
    `${status === 'pass' ? 'meets' : 'below'} the ${percent(threshold)} threshold${strict ? ' (strict)' : ''}`,
  ];
  if (baseline !== undefined && baseline.runs > 0 && pValue !== undefined) {
    const was = `${String(baseline.passes)}/${String(baseline.runs)}`;
    parts.push(
      trend === 'regressed'
        ? `regressed from ${was} (${formatPValue(pValue)})`
        : `down from ${was}, likely noise (${formatPValue(pValue)})`,
    );
  }

  return {
    status,
    flaky,
    trend,
    passRate: rate,
    interval,
    pValue,
    reason: `${parts.join('; ')}.`,
  };
}
