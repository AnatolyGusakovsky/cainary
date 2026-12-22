import { assertInteger } from './validate.js';
import type { RunResults } from './verdict.js';

/** What a check receives on each run. */
export interface RunContext {
  /** Zero-based index of this run. */
  readonly index: number;
  /** Aborted when the run times out. Pass it on to network calls so they stop early. */
  readonly signal: AbortSignal;
}

/**
 * A check that is run repeatedly. It passes when it returns anything but `false`, including nothing
 * (so `expect`-style checks work), and fails when it returns `false` or throws. Use `classifyError` to count some thrown errors as errored runs.
 */
// `void` lets checks that only call `expect(...)` and return nothing type-check.
// eslint-disable-next-line @typescript-eslint/no-invalid-void-type
export type Check = (context: RunContext) => boolean | void | Promise<boolean | void>;

/** The outcome of one run. */
export type RunOutcome = 'pass' | 'fail' | 'error';

/** A record of one run. */
export interface RunRecord {
  readonly index: number;
  readonly outcome: RunOutcome;
  /** Wall-clock duration in milliseconds. */
  readonly durationMs: number;
  /** The thrown error, if the run threw or timed out. */
  readonly error?: unknown;
}

/** Options for {@link repeat}. */
export interface RepeatOptions {
  /** How many times to run the check. An integer >= 1. */
  readonly runs: number;
  /** How many runs may be in flight at once. Defaults to 1. */
  readonly concurrency?: number;
  /** Per-run time limit in milliseconds. A run that exceeds it counts as errored. */
  readonly timeoutMs?: number;
  /**
   * Overall time budget in milliseconds. Once it is spent no new runs start; runs already in
   * flight finish. Runs that never started are reported as `skipped`.
   */
  readonly budgetMs?: number;
  /**
   * Decides whether a thrown error is a failed run or an errored run (for example a rate limit
   * or a network error). Errored runs are excluded from the pass rate. Defaults to `'fail'`.
   */
  readonly classifyError?: (error: unknown) => 'fail' | 'error';
  /** Clock used for durations and the budget. Defaults to `performance.now`. */
  readonly now?: () => number;
}

/** The result of {@link repeat}. */
export interface RepeatResult extends RunResults {
  /** Runs that never started because the budget ran out. */
  readonly skipped: number;
  /** One record per started run, ordered by index. */
  readonly records: readonly RunRecord[];
}

/** Thrown, and passed to `signal.reason`, when a run exceeds `timeoutMs`. */
export class RunTimeoutError extends Error {
  override readonly name = 'RunTimeoutError';
}

async function runOnce(
  check: Check,
  index: number,
  timeoutMs: number | undefined,
  classifyError: (error: unknown) => 'fail' | 'error',
  now: () => number,
): Promise<RunRecord> {
  const controller = new AbortController();
  const started = now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout =
    timeoutMs === undefined
      ? undefined
      : new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            const error = new RunTimeoutError(
              `Run ${String(index)} timed out after ${String(timeoutMs)} ms`,
            );
            controller.abort(error);
            reject(error);
          }, timeoutMs);
        });

  try {
    const attempt = Promise.resolve().then(() => check({ index, signal: controller.signal }));
    const value = await (timeout === undefined ? attempt : Promise.race([attempt, timeout]));
    return { index, outcome: value === false ? 'fail' : 'pass', durationMs: now() - started };
  } catch (error) {
    const outcome = error instanceof RunTimeoutError ? 'error' : classifyError(error);
    return { index, outcome, durationMs: now() - started, error };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs a check several times, with optional parallelism and time limits, and counts the outcomes.
 * Pass the result to {@link evaluate} for a verdict.
 */
export async function repeat(check: Check, options: RepeatOptions): Promise<RepeatResult> {
  const {
    runs,
    concurrency = 1,
    timeoutMs,
    budgetMs,
    classifyError = () => 'fail',
    now = () => performance.now(),
  } = options;
  assertInteger('runs', runs, 1);
  assertInteger('concurrency', concurrency, 1);
  if (timeoutMs !== undefined) {
    assertInteger('timeoutMs', timeoutMs, 1);
  }
  if (budgetMs !== undefined) {
    assertInteger('budgetMs', budgetMs, 1);
  }

  const deadline = budgetMs === undefined ? Infinity : now() + budgetMs;
  const records: RunRecord[] = [];
  let next = 0;

  const worker = async (): Promise<void> => {
    while (next < runs && now() < deadline) {
      const index = next++;
      records.push(await runOnce(check, index, timeoutMs, classifyError, now));
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, runs) }, worker));

  records.sort((a, b) => a.index - b.index);
  let passes = 0;
  let failures = 0;
  for (const record of records) {
    if (record.outcome === 'pass') passes++;
    else if (record.outcome === 'fail') failures++;
  }
  const errors = records.length - passes - failures;
  return { passes, runs: passes + failures, errors, skipped: runs - records.length, records };
}
