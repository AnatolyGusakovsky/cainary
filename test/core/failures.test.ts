import { describe, expect, it } from 'vitest';
import { describeFailures, failureMessage, summarizeFailures } from '../../src/core/failures.js';
import type { RunRecord } from '../../src/core/repeat.js';

const fail = (index: number, error?: unknown): RunRecord =>
  error === undefined
    ? { index, outcome: 'fail', durationMs: 1 }
    : { index, outcome: 'fail', durationMs: 1, error };

describe('failureMessage', () => {
  it('describes a check that returned false', () => {
    expect(failureMessage(fail(0))).toBe('returned false');
  });

  it('takes the first non-empty line and strips colour codes', () => {
    const error = new Error(
      '\n  \u001b[2mexpect(\u001b[22mreceived).toContain()\n\nExpected: "90 days"',
    );
    expect(failureMessage(fail(0, error))).toBe('expect(received).toContain()');
  });

  it('cuts long messages', () => {
    const message = failureMessage(fail(0, new Error('x'.repeat(300))));
    expect(message).toHaveLength(160);
    expect(message.endsWith('…')).toBe(true);
  });

  it('handles thrown values that are not errors', () => {
    expect(failureMessage(fail(0, 'plain string'))).toBe('plain string');
    expect(failureMessage(fail(0, { code: 429 }))).toBe('{"code":429}');
    expect(failureMessage({ index: 0, outcome: 'fail', durationMs: 1, error: undefined })).toBe(
      'threw undefined',
    );
    const circular: Record<string, unknown> = {};
    circular['self'] = circular;
    expect(failureMessage(fail(0, circular))).toBe('threw a value that cannot be shown');
    expect(failureMessage(fail(0, new Error('')))).toBe('threw an error with no message');
  });
});

describe('summarizeFailures', () => {
  it('groups by message and outcome, most frequent first, ties by first occurrence', () => {
    const records: RunRecord[] = [
      { index: 0, outcome: 'pass', durationMs: 1 },
      fail(1, new Error('Missing "90 days"')),
      fail(2),
      fail(3, new Error('Missing "90 days"')),
      { index: 4, outcome: 'error', durationMs: 1, error: new Error('rate limited') },
      fail(5),
      fail(6, new Error('Missing "90 days"')),
      { index: 7, outcome: 'error', durationMs: 1, error: new Error('rate limited') },
      fail(8, new Error('rare')),
    ];
    expect(summarizeFailures(records)).toEqual([
      { message: 'Missing "90 days"', outcome: 'fail', count: 3 },
      { message: 'returned false', outcome: 'fail', count: 2 },
      { message: 'rate limited', outcome: 'error', count: 2 },
    ]);
    expect(summarizeFailures(records, 1)).toHaveLength(1);
  });

  it('is empty when every run passed', () => {
    expect(summarizeFailures([{ index: 0, outcome: 'pass', durationMs: 1 }])).toEqual([]);
  });
});

describe('describeFailures', () => {
  it('formats one sentence', () => {
    expect(
      describeFailures([
        { message: 'Missing "90 days"', outcome: 'fail', count: 3 },
        { message: 'rate limited', outcome: 'error', count: 1 },
      ]),
    ).toBe('Failures: Missing "90 days" (3×); rate limited (1×, errored).');
    expect(describeFailures([])).toBe('');
  });
});
