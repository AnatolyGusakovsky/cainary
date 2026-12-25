import { dirname, resolve } from 'node:path';
import type { TestInfo } from '@playwright/test';
import type { Baseline } from '../core/baseline.js';
import { describeFailures, summarizeFailures } from '../core/failures.js';
import { repeat } from '../core/repeat.js';
import type { Check, RepeatOptions } from '../core/repeat.js';
import { evaluate } from '../core/verdict.js';
import type { EvaluateOptions, Verdict } from '../core/verdict.js';
import { readBaselineFile } from './files.js';
import { ATTACHMENT_NAME } from './payload.js';
import type { CheckPayload } from './payload.js';

/** Options for {@link reliably}. */
export interface ReliablyOptions
  extends Omit<RepeatOptions, 'runs' | 'now'>, Omit<EvaluateOptions, 'baseline'> {
  /** How many times to run the check. Defaults to 10. */
  readonly runs?: number;
  /**
   * How many times to run the check when recording a baseline (`CAINARY_UPDATE_BASELINE=1`).
   * Baselines are recorded rarely, so a larger number here makes later regressions much easier
   * to detect at little cost. Defaults to `runs`. See docs/choosing-runs.md.
   */
  readonly baselineRuns?: number;
  /**
   * Name of this check within the test. Needed only when one test calls `reliably` more than
   * once and you want stable baseline entries that survive reordering. Without it, the second and
   * later calls are numbered (`#2`, `#3`, ...).
   */
  readonly name?: string;
  /**
   * Path of the baseline file, relative to the Playwright config file. Defaults to the
   * `CAINARY_BASELINE` environment variable, or `cainary-baseline.json`.
   */
  readonly baselinePath?: string;
  /** Fail the test when the pass rate dropped significantly against the baseline. Defaults to true. */
  readonly failOnRegression?: boolean;
}

/** The parts of Playwright's `TestInfo` that Cainary uses. */
export type TestInfoLike = Pick<TestInfo, 'titlePath' | 'annotations' | 'attach'> & {
  readonly project: Pick<TestInfo['project'], 'name'>;
  readonly config: Pick<TestInfo['config'], 'configFile' | 'rootDir'>;
};

/** Environment variables that change Cainary's behaviour. */
export interface CainaryEnv {
  readonly CAINARY_BASELINE?: string | undefined;
  readonly CAINARY_UPDATE_BASELINE?: string | undefined;
}

const DEFAULT_RUNS = 10;
const DEFAULT_BASELINE = 'cainary-baseline.json';

const callCounts = new WeakMap<object, number>();
const baselineCache = new Map<string, Promise<Baseline | undefined>>();

/** Clears the per-process baseline cache. Exported for tests. */
export function clearBaselineCache(): void {
  baselineCache.clear();
}

/** The stable ID of a check: project, title path and, if needed, a name or call number. */
export function checkId(info: TestInfoLike, name: string | undefined, call: number): string {
  const parts = [...info.titlePath];
  if (name !== undefined) {
    parts.push(name);
  } else if (call > 1) {
    parts.push(`#${String(call)}`);
  }
  const id = parts.join(' > ');
  return info.project.name === '' ? id : `[${info.project.name}] ${id}`;
}

function isTruthy(value: string | undefined): boolean {
  return value !== undefined && !['', '0', 'false', 'no'].includes(value.toLowerCase());
}

/** Thrown by {@link reliably} when a check fails its threshold or regresses. */
export class ReliabilityError extends Error {
  override readonly name = 'ReliabilityError';

  constructor(
    message: string,
    readonly verdict: Verdict,
  ) {
    super(message);
  }
}

/**
 * Implementation of {@link reliably} with the test info and environment passed in, so it can be
 * tested without the Playwright runner.
 */
export async function runReliably(
  info: TestInfoLike,
  check: Check,
  options: ReliablyOptions,
  env: CainaryEnv = process.env,
): Promise<Verdict> {
  const {
    runs = DEFAULT_RUNS,
    baselineRuns,
    name,
    baselinePath = env.CAINARY_BASELINE ?? DEFAULT_BASELINE,
    failOnRegression = true,
    concurrency,
    timeoutMs,
    budgetMs,
    classifyError,
    threshold,
    strict,
    confidence,
    alpha,
  } = options;

  const call = (callCounts.get(info) ?? 0) + 1;
  callCounts.set(info, call);
  const id = checkId(info, name, call);
  const configDir =
    info.config.configFile === undefined ? info.config.rootDir : dirname(info.config.configFile);
  const absoluteBaseline = resolve(configDir, baselinePath);
  const update = isTruthy(env.CAINARY_UPDATE_BASELINE);

  let baselineEntry: Baseline['tests'][string] | undefined;
  if (!update) {
    let cached = baselineCache.get(absoluteBaseline);
    if (cached === undefined) {
      cached = readBaselineFile(absoluteBaseline);
      baselineCache.set(absoluteBaseline, cached);
    }
    baselineEntry = (await cached)?.tests[id];
  }

  const results = await repeat(check, {
    runs: update ? (baselineRuns ?? runs) : runs,
    ...(concurrency === undefined ? {} : { concurrency }),
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
    ...(budgetMs === undefined ? {} : { budgetMs }),
    ...(classifyError === undefined ? {} : { classifyError }),
  });
  const verdict = evaluate(results, {
    threshold,
    baseline: baselineEntry,
    ...(strict === undefined ? {} : { strict }),
    ...(confidence === undefined ? {} : { confidence }),
    ...(alpha === undefined ? {} : { alpha }),
  });

  const skippedNote =
    results.skipped === 0
      ? ''
      : ` ${String(results.skipped)} run${results.skipped === 1 ? '' : 's'} skipped: time budget spent.`;
  const failures = summarizeFailures(results.records);
  const failureNote = failures.length === 0 ? '' : ` ${describeFailures(failures)}`;
  const reason = `${verdict.reason}${skippedNote}${failureNote}`;
  const label = name === undefined ? '' : `${name}: `;
  info.annotations.push({ type: 'cainary', description: `${label}${reason}` });

  const payload: CheckPayload = {
    version: 1,
    id,
    baselinePath: absoluteBaseline,
    update,
    failures,
    results: {
      passes: results.passes,
      runs: results.runs,
      errors: results.errors,
      skipped: results.skipped,
    },
    verdict: {
      ...verdict,
      reason,
      interval:
        verdict.interval === undefined
          ? undefined
          : { lower: verdict.interval.lower, upper: verdict.interval.upper },
    },
  };
  await info.attach(ATTACHMENT_NAME, {
    body: JSON.stringify(payload),
    contentType: 'application/json',
  });

  if (verdict.status === 'fail') {
    throw new ReliabilityError(`${label}${reason}`, verdict);
  }
  if (failOnRegression && verdict.trend === 'regressed') {
    throw new ReliabilityError(`${label}Regression: ${reason}`, verdict);
  }
  return verdict;
}
