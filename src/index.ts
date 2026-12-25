/**
 * Cainary: statistically reliable tests for AI features.
 *
 * The public API is built up phase by phase. See docs/PROGRESS.md.
 */

/** The package name, exported so consumers and tests can verify the entry point loads. */
export const packageName = 'cainary';

export * from './core/index.js';
export {
  CheckFailure,
  forbidContent,
  requireConsistent,
  requireFacts,
  requireJson,
  judge,
  judgePrompt,
  JudgeError,
} from './checks/index.js';
export type {
  AskModel,
  ConsistencyOptions,
  CriterionVerdict,
  JudgeOptions,
  MatchOptions,
  Pattern,
  Validator,
} from './checks/index.js';
