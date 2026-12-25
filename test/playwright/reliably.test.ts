import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { createBaseline, serializeBaseline, updateBaseline } from '../../src/core/baseline.js';
import { parsePayload } from '../../src/playwright/payload.js';
import {
  ReliabilityError,
  checkId,
  clearBaselineCache,
  runReliably,
} from '../../src/playwright/reliably.js';
import { fakeInfo, tempDir } from './helpers.js';

const ID = 'bot.spec.ts > refunds > states the rule';

async function writeBaseline(
  dir: string,
  passes: number,
  runs: number,
  file = 'cainary-baseline.json',
): Promise<void> {
  const baseline = updateBaseline(createBaseline(), { [ID]: { passes, runs, errors: 0 } });
  await writeFile(join(dir, file), serializeBaseline(baseline));
}

beforeEach(() => {
  clearBaselineCache();
});

describe('checkId', () => {
  it('joins the title path and adds the project, a name or a call number', () => {
    const info = fakeInfo('/x');
    expect(checkId(info, undefined, 1)).toBe(ID);
    expect(checkId(info, undefined, 2)).toBe(`${ID} > #2`);
    expect(checkId(info, 'tone', 2)).toBe(`${ID} > tone`);
    expect(checkId(fakeInfo('/x', { project: { name: 'chromium' } }), undefined, 1)).toBe(
      `[chromium] ${ID}`,
    );
  });
});

describe('runReliably', () => {
  it('passes, annotates and attaches the payload', async () => {
    const dir = await tempDir();
    const info = fakeInfo(dir);
    const verdict = await runReliably(info, ({ index }) => index !== 0, { threshold: 0.8 }, {});

    expect(verdict.status).toBe('pass');
    expect(info.annotations).toEqual([
      {
        type: 'cainary',
        description:
          '9/10 passed (90%, 95% CI 60%–98%); meets the 80% threshold. Failures: returned false (1×).',
      },
    ]);
    const payload = parsePayload(info.attachments[0]?.body ?? '');
    expect(payload).toMatchObject({
      id: ID,
      baselinePath: join(dir, 'cainary-baseline.json'),
      update: false,
      results: { passes: 9, runs: 10, errors: 0, skipped: 0 },
      failures: [{ message: 'returned false', outcome: 'fail', count: 1 }],
      verdict: { status: 'pass', trend: 'no-baseline' },
    });
    expect(info.attachments[0]?.contentType).toBe('application/json');
  });

  it('throws a ReliabilityError below the threshold', async () => {
    const info = fakeInfo(await tempDir());
    const run = runReliably(info, () => false, { threshold: 0.5, runs: 4 }, {});
    await expect(run).rejects.toThrow(ReliabilityError);
    await expect(
      runReliably(info, () => false, { threshold: 0.5, runs: 4, name: 'x' }, {}),
    ).rejects.toThrow('x: 0/4 passed');
  });

  it('compares with the baseline and fails on a regression', async () => {
    const dir = await tempDir();
    await writeBaseline(dir, 19, 20);
    const check = ({ index }: { index: number }): boolean => index % 10 > 2;

    const error: unknown = await runReliably(
      fakeInfo(dir),
      check,
      { threshold: 0.5, runs: 20 },
      {},
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ReliabilityError);
    expect((error as ReliabilityError).message).toContain('Regression: 14/20 passed');
    expect((error as ReliabilityError).verdict.trend).toBe('regressed');

    const verdict = await runReliably(
      fakeInfo(dir),
      check,
      { threshold: 0.5, runs: 20, failOnRegression: false },
      {},
    );
    expect(verdict.trend).toBe('regressed');
  });

  it('honours a custom baseline path from options or the environment', async () => {
    const dir = await tempDir();
    await writeBaseline(dir, 10, 10, 'custom.json');
    const fromOption = await runReliably(
      fakeInfo(dir),
      () => true,
      { threshold: 0.5, baselinePath: 'custom.json' },
      {},
    );
    expect(fromOption.trend).toBe('steady');
    const fromEnv = await runReliably(
      fakeInfo(dir),
      () => true,
      { threshold: 0.5 },
      { CAINARY_BASELINE: 'custom.json' },
    );
    expect(fromEnv.trend).toBe('steady');
  });

  it('falls back to rootDir without a config file', async () => {
    const dir = await tempDir();
    const info = fakeInfo(dir, { config: { rootDir: dir } });
    await runReliably(info, () => true, { threshold: 0.5, runs: 1 }, {});
    expect(parsePayload(info.attachments[0]?.body ?? '')?.baselinePath).toBe(
      join(dir, 'cainary-baseline.json'),
    );
  });

  it('skips the baseline in update mode', async () => {
    const dir = await tempDir();
    await writeBaseline(dir, 20, 20);
    const info = fakeInfo(dir);
    const verdict = await runReliably(
      info,
      ({ index }) => index > 3,
      { threshold: 0.5 },
      { CAINARY_UPDATE_BASELINE: '1' },
    );
    expect(verdict.trend).toBe('no-baseline');
    expect(parsePayload(info.attachments[0]?.body ?? '')?.update).toBe(true);
  });

  it('uses baselineRuns only when recording a baseline', async () => {
    const dir = await tempDir();
    const recording = fakeInfo(dir);
    await runReliably(
      recording,
      () => true,
      { threshold: 0.5, runs: 4, baselineRuns: 12 },
      { CAINARY_UPDATE_BASELINE: '1' },
    );
    expect(parsePayload(recording.attachments[0]?.body ?? '')?.results.runs).toBe(12);

    const normal = fakeInfo(dir);
    await runReliably(normal, () => true, { threshold: 0.5, runs: 4, baselineRuns: 12 }, {});
    expect(parsePayload(normal.attachments[0]?.body ?? '')?.results.runs).toBe(4);
  });

  it.each(['', '0', 'false', 'no'])('treats CAINARY_UPDATE_BASELINE=%j as off', async (value) => {
    const info = fakeInfo(await tempDir());
    await runReliably(
      info,
      () => true,
      { threshold: 0.5, runs: 1 },
      { CAINARY_UPDATE_BASELINE: value },
    );
    expect(parsePayload(info.attachments[0]?.body ?? '')?.update).toBe(false);
  });

  it('numbers repeated calls within one test', async () => {
    const info = fakeInfo(await tempDir());
    await runReliably(info, () => true, { threshold: 0.5, runs: 1 }, {});
    await runReliably(info, () => true, { threshold: 0.5, runs: 1 }, {});
    expect(info.attachments.map((a) => parsePayload(a.body)?.id)).toEqual([ID, `${ID} > #2`]);
  });

  it('passes runner options through and reports skipped runs', async () => {
    const info = fakeInfo(await tempDir());
    let active = 0;
    let peak = 0;
    const verdict = await runReliably(
      info,
      async () => {
        active++;
        peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 30));
        active--;
        throw new Error('rate limited');
      },
      {
        threshold: 0.5,
        runs: 6,
        concurrency: 2,
        timeoutMs: 1000,
        budgetMs: 40,
        classifyError: () => 'error',
        strict: true,
        confidence: 0.9,
        alpha: 0.1,
      },
      {},
    ).catch((e: unknown) => (e as ReliabilityError).verdict);
    expect(peak).toBe(2);
    expect(verdict.status).toBe('fail');
    expect(verdict.reason).toContain('No scored runs');
    expect(info.annotations[0]?.description).toMatch(
      /\d runs skipped: time budget spent\. Failures: rate limited \(\d×, errored\)\.$/,
    );
  });

  it('fails loudly on an invalid baseline file', async () => {
    const dir = await tempDir();
    await writeFile(join(dir, 'cainary-baseline.json'), '{"format":"nope"}');
    await expect(runReliably(fakeInfo(dir), () => true, { threshold: 0.5 }, {})).rejects.toThrow(
      'cainary-baseline.json: Baseline format must be',
    );
  });
});

describe('runReliably skipped-run note', () => {
  it('uses the singular for one skipped run', async () => {
    let started = 0;
    const info = fakeInfo(await tempDir());
    // The first run starts at once and outlasts the 1 ms budget, so the second never starts.
    await runReliably(
      info,
      async () => {
        started++;
        await new Promise((r) => setTimeout(r, 20));
        return true;
      },
      { threshold: 0.5, runs: 2, budgetMs: 1 },
      {},
    );
    expect(started).toBe(1);
    expect(info.annotations[0]?.description).toMatch(/ 1 run skipped: time budget spent\.$/);
  });
});
