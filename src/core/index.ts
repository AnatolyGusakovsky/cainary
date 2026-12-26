export { normalQuantile } from './normal.js';
export { passRate, passHatK, wilsonInterval } from './proportion.js';
export type { ConfidenceInterval } from './proportion.js';
export { fisherExactDrop } from './fisher.js';
export type { Counts } from './fisher.js';
export { evaluate, formatPValue } from './verdict.js';
export type { EvaluateOptions, RunResults, Trend, Verdict } from './verdict.js';
export {
  BASELINE_FORMAT,
  BASELINE_VERSION,
  BaselineError,
  createBaseline,
  parseBaseline,
  serializeBaseline,
  updateBaseline,
} from './baseline.js';
export type { Baseline, BaselineEntry } from './baseline.js';
export { repeat, RunTimeoutError } from './repeat.js';
export type {
  Check,
  RepeatOptions,
  RepeatResult,
  RunContext,
  RunOutcome,
  RunRecord,
} from './repeat.js';
export { describeFailures, failureMessage, summarizeFailures } from './failures.js';
export type { FailureSummary } from './failures.js';
