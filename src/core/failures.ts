import type { RunOutcome, RunRecord } from './repeat.js';

/** A failure message and how many runs produced it. */
export interface FailureSummary {
  readonly message: string;
  readonly outcome: Exclude<RunOutcome, 'pass'>;
  readonly count: number;
}

const MAX_LENGTH = 160;
// Strips ANSI colour codes, which Playwright's expect adds to messages.
// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g;

function errorToText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    // JSON.stringify returns undefined for undefined, functions and symbols.
    const json = JSON.stringify(error) as string | undefined;
    return json ?? `threw ${typeof error}`;
  } catch {
    return 'threw a value that cannot be shown';
  }
}

/** The first meaningful line of an error, without colour codes, cut to a readable length. */
export function failureMessage(record: RunRecord): string {
  if (!('error' in record)) {
    return 'returned false';
  }
  const raw = errorToText(record.error);
  const line =
    raw
      .replace(ANSI, '')
      .split('\n')
      .map((part) => part.trim())
      .find((part) => part !== '') ?? 'threw an error with no message';
  return line.length > MAX_LENGTH ? `${line.slice(0, MAX_LENGTH - 1)}…` : line;
}

/**
 * Groups the failed and errored runs by message, most frequent first, so a report can say why a
 * check failed, not only how often.
 *
 * @param limit - Maximum number of distinct messages to return. Defaults to 3.
 */
export function summarizeFailures(
  records: readonly RunRecord[],
  limit = 3,
): readonly FailureSummary[] {
  const groups = new Map<
    string,
    { outcome: FailureSummary['outcome']; count: number; first: number }
  >();
  for (const record of records) {
    if (record.outcome === 'pass') continue;
    const message = failureMessage(record);
    const key = `${record.outcome}\u0000${message}`;
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, { outcome: record.outcome, count: 1, first: record.index });
    } else {
      group.count++;
    }
  }
  return [...groups.entries()]
    .sort(([, a], [, b]) => b.count - a.count || a.first - b.first)
    .slice(0, limit)
    .map(([key, { outcome, count }]) => ({
      message: key.slice(key.indexOf('\u0000') + 1),
      outcome,
      count,
    }));
}

/** Formats failure summaries as one sentence for a report, or an empty string when there are none. */
export function describeFailures(failures: readonly FailureSummary[]): string {
  if (failures.length === 0) {
    return '';
  }
  const parts = failures.map(
    ({ message, outcome, count }) =>
      `${message} (${String(count)}×${outcome === 'error' ? ', errored' : ''})`,
  );
  return `Failures: ${parts.join('; ')}.`;
}
