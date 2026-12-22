import { describe, expect, it } from 'vitest';
import { repeat, RunTimeoutError } from '../../src/core/repeat.js';

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe('repeat', () => {
  it('counts passes and failures', async () => {
    const result = await repeat(({ index }) => index % 4 !== 0, { runs: 8 });
    expect(result).toMatchObject({ passes: 6, runs: 8, errors: 0, skipped: 0 });
    expect(result.records.map((r) => r.outcome)).toEqual([
      'fail',
      'pass',
      'pass',
      'pass',
      'fail',
      'pass',
      'pass',
      'pass',
    ]);
  });

  it('treats a check without a return value as a pass and a throw as a failure', async () => {
    const result = await repeat(
      ({ index }) => {
        if (index === 1) throw new Error('assertion failed');
      },
      { runs: 3 },
    );
    expect(result).toMatchObject({ passes: 2, runs: 3, errors: 0 });
    expect(result.records[1]?.error).toBeInstanceOf(Error);
  });

  it('supports async checks', async () => {
    const result = await repeat(
      async ({ index }) => {
        await sleep(1);
        return index !== 0;
      },
      { runs: 3 },
    );
    expect(result).toMatchObject({ passes: 2, runs: 3 });
  });

  it('excludes errors classified as errored runs', async () => {
    const result = await repeat(
      ({ index }) => {
        if (index === 0) throw new Error('rate limited');
        if (index === 1) throw new Error('wrong answer');
        return true;
      },
      {
        runs: 4,
        classifyError: (error) => ((error as Error).message === 'rate limited' ? 'error' : 'fail'),
      },
    );
    expect(result).toMatchObject({ passes: 2, runs: 3, errors: 1 });
  });

  it('counts timed-out runs as errored and aborts their signal', async () => {
    let aborted = false;
    const result = await repeat(
      async ({ index, signal }) => {
        if (index === 0) {
          signal.addEventListener('abort', () => {
            aborted = signal.reason instanceof RunTimeoutError;
          });
          await sleep(200);
        }
        return true;
      },
      { runs: 2, timeoutMs: 20 },
    );
    expect(result).toMatchObject({ passes: 1, runs: 1, errors: 1 });
    expect(result.records[0]?.error).toBeInstanceOf(RunTimeoutError);
    expect(aborted).toBe(true);
  });

  it('never runs more checks at once than the concurrency limit', async () => {
    let active = 0;
    let peak = 0;
    const result = await repeat(
      async () => {
        active++;
        peak = Math.max(peak, active);
        await sleep(5);
        active--;
        return true;
      },
      { runs: 10, concurrency: 3 },
    );
    expect(peak).toBe(3);
    expect(result.records.map((r) => r.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('stops starting runs once the budget is spent', async () => {
    let clock = 0;
    const result = await repeat(
      () => {
        clock += 40;
        return true;
      },
      { runs: 10, budgetMs: 100, now: () => clock },
    );
    // Runs start at t = 0, 40 and 80; the budget ends at 100.
    expect(result).toMatchObject({ passes: 3, runs: 3, skipped: 7 });
    expect(result.records[0]?.durationMs).toBe(40);
  });

  it.each([
    [{ runs: 0 }],
    [{ runs: 1.5 }],
    [{ runs: 2, concurrency: 0 }],
    [{ runs: 2, timeoutMs: 0 }],
    [{ runs: 2, budgetMs: -1 }],
  ])('rejects invalid options %o', async (options) => {
    await expect(repeat(() => true, options)).rejects.toThrow(RangeError);
  });
});
