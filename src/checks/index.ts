/**
 * Ready-made checks for AI output. Each one throws a {@link CheckFailure} with a readable message
 * when the output does not meet it, so it can be used directly inside `reliably` or `repeat`.
 */
export {
  CheckFailure,
  forbidContent,
  requireConsistent,
  requireFacts,
  requireJson,
} from './basic.js';
export type { ConsistencyOptions, MatchOptions, Pattern, Validator } from './basic.js';
export { JudgeError, judge, judgePrompt } from './judge.js';
export type { AskModel, CriterionVerdict, JudgeOptions } from './judge.js';
