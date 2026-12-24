import type { FailureSummary } from '../core/failures.js';
import type { RepeatResult } from '../core/repeat.js';
import type { Verdict } from '../core/verdict.js';

/** Name of the test attachment that carries Cainary's results to the reporter. */
export const ATTACHMENT_NAME = 'cainary';

/** The JSON body of a Cainary attachment. Version 1. */
export interface CheckPayload {
  readonly version: 1;
  /** Stable ID of this check, the key in the baseline file. */
  readonly id: string;
  /** Absolute path of the baseline file this check reads or updates. */
  readonly baselinePath: string;
  /** True when the run was asked to record a new baseline. */
  readonly update: boolean;
  /** The most common failure messages, most frequent first. Absent in payloads from older versions. */
  readonly failures?: readonly FailureSummary[];
  readonly results: Pick<RepeatResult, 'passes' | 'runs' | 'errors' | 'skipped'>;
  readonly verdict: Omit<Verdict, 'interval'> & {
    readonly interval: { readonly lower: number; readonly upper: number } | undefined;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Parses an attachment body, returning `undefined` for anything that is not a version 1 payload. */
export function parsePayload(body: Buffer | string): CheckPayload | undefined {
  try {
    const data: unknown = JSON.parse(body.toString());
    if (
      isRecord(data) &&
      data['version'] === 1 &&
      typeof data['id'] === 'string' &&
      typeof data['baselinePath'] === 'string' &&
      typeof data['update'] === 'boolean' &&
      isRecord(data['results']) &&
      isRecord(data['verdict'])
    ) {
      return data as unknown as CheckPayload;
    }
  } catch {
    // Not JSON: not ours.
  }
  return undefined;
}
