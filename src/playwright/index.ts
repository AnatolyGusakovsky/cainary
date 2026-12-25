import { test } from '@playwright/test';
import type { Check } from '../core/repeat.js';
import type { Verdict } from '../core/verdict.js';
import { runReliably } from './reliably.js';
import type { ReliablyOptions } from './reliably.js';

export { ReliabilityError, checkId } from './reliably.js';
export type { ReliablyOptions } from './reliably.js';
export type { Check, RunContext } from '../core/repeat.js';
export type { Verdict } from '../core/verdict.js';

/**
 * Runs an AI check several times inside a Playwright test and fails the test unless the pass
 * rate meets the threshold. When a baseline exists, a statistically significant drop also fails
 * the test. The result is shown as a test annotation and passed to `cainary/reporter`.
 *
 * Set `CAINARY_UPDATE_BASELINE=1` and add `cainary/reporter` to record a new baseline.
 *
 * @example
 * ```ts
 * test('states the refund rule', async () => {
 *   await reliably(async () => {
 *     const answer = await askSupportBot('Can I get a refund after 60 days?');
 *     expect(answer).toContain('90 days');
 *   }, { runs: 10, threshold: 0.9 });
 * });
 * ```
 */
export function reliably(check: Check, options: ReliablyOptions): Promise<Verdict> {
  return runReliably(test.info(), check, options);
}
export {
  CheckFailure,
  forbidContent,
  requireConsistent,
  requireFacts,
  requireJson,
  judge,
  judgePrompt,
  JudgeError,
} from '../checks/index.js';
export type {
  AskModel,
  ConsistencyOptions,
  CriterionVerdict,
  JudgeOptions,
  MatchOptions,
  Pattern,
  Validator,
} from '../checks/index.js';
