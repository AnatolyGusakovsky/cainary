import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FullConfig, TestCase, TestResult } from '@playwright/test/reporter';
import { describe, expect, it } from 'vitest';
import {
  parseBaseline,
  serializeBaseline,
  createBaseline,
  updateBaseline,
} from '../../src/core/baseline.js';
import type { CheckPayload } from '../../src/playwright/payload.js';
import CainaryReporter, { summarize, toMarkdown, toReport } from '../../src/reporters/index.js';
import type { Report } from '../../src/reporters/index.js';
import { tempDir } from './helpers.js';

function payload(
  id: string,
  overrides: Partial<CheckPayload> & {
    status?: 'pass' | 'fail';
    trend?: CheckPayload['verdict']['trend'];
    flaky?: boolean;
  } = {},
): CheckPayload {
  const { status = 'pass', trend = 'no-baseline', flaky = false, ...rest } = overrides;
  return {
    version: 1,
    id,
    baselinePath: '/tmp/none.json',
    update: false,
    results: { passes: 9, runs: 10, errors: 0, skipped: 0 },
    verdict: {
      status,
      trend,
      flaky,
      passRate: 0.9,
      interval: { lower: 0.6, upper: 0.98 },
      pValue: undefined,
      reason: `${id} reason`,
    },
    ...rest,
  };
}

function result(...payloads: (CheckPayload | string)[]): TestResult {
  return {
    attachments: [
      { name: 'other', contentType: 'text/plain', body: Buffer.from('x') },
      { name: 'cainary', contentType: 'application/json' },
      ...payloads.map((p) => ({
        name: 'cainary',
        contentType: 'application/json',
        body: Buffer.from(typeof p === 'string' ? p : JSON.stringify(p)),
      })),
    ],
  } as unknown as TestResult;
}

const testCase = {} as TestCase;

describe('summarize', () => {
  it('counts outcomes and lists failed, regressed and flaky checks once each', () => {
    const text = summarize([
      payload('a'),
      payload('b', { status: 'fail', flaky: true }),
      payload('c', { trend: 'regressed', flaky: true }),
      payload('d', { flaky: true }),
    ]);
    expect(text).toBe(
      [
        '',
        'Cainary: 4 checks, 3 passed, 1 failed, 1 regressed, 3 flaky',
        '  Failed:',
        '    b: b reason',
        '  Regressed:',
        '    c: c reason',
        '  Flaky:',
        '    d: d reason',
        '',
      ].join('\n'),
    );
  });

  it('warns about chance findings with many checks', () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      payload(String(i), { trend: i === 0 ? 'regressed' : 'steady' }),
    );
    expect(summarize(many)).toContain('by chance alone');
    expect(summarize([payload('x')])).toContain('1 check,');
  });
});

describe('CainaryReporter', () => {
  it('prints nothing when there are no checks', async () => {
    const out: string[] = [];
    const reporter = new CainaryReporter({ write: (t) => out.push(t), githubSummary: false });
    reporter.onBegin();
    reporter.onTestEnd(testCase, result('not json'));
    await reporter.onEnd();
    expect(out).toEqual([]);
    expect(reporter.printsToStdio()).toBe(false);
  });

  it('keeps the latest attempt of a retried check', async () => {
    const out: string[] = [];
    const reporter = new CainaryReporter({ write: (t) => out.push(t), githubSummary: false });
    reporter.onTestEnd(testCase, result(payload('a', { status: 'fail' })));
    reporter.onTestEnd(testCase, result(payload('a')));
    await reporter.onEnd();
    expect(out.join('')).toContain('1 check, 1 passed, 0 failed');
  });

  it('writes update-mode results into each baseline file and keeps other entries', async () => {
    const dir = await tempDir();
    const first = join(dir, 'first.json');
    const second = join(dir, 'second.json');
    const existing = updateBaseline(createBaseline(), { kept: { passes: 1, runs: 1, errors: 0 } });
    await writeFile(first, serializeBaseline(existing));

    const out: string[] = [];
    const reporter = new CainaryReporter({ write: (t) => out.push(t), githubSummary: false });
    reporter.onTestEnd(
      testCase,
      result(
        payload('a', { update: true, baselinePath: first }),
        payload('b', { update: true, baselinePath: first }),
        payload('c', { update: true, baselinePath: second }),
        payload('d', { baselinePath: second }),
      ),
    );
    await reporter.onEnd();

    const one = parseBaseline(await readFile(first, 'utf8'));
    const two = parseBaseline(await readFile(second, 'utf8'));
    expect(Object.keys(one.tests)).toEqual(['a', 'b', 'kept']);
    expect(Object.keys(two.tests)).toEqual(['c']);
    expect(two.tests['c']).toMatchObject({ passes: 9, runs: 10, errors: 0 });
    expect(out.join('')).toContain(`recorded 2 checks in ${first}`);
    expect(out.join('')).toContain(`recorded 1 check in ${second}`);
  });

  it('writes to standard output by default', async () => {
    const reporter = new CainaryReporter({ githubSummary: false });
    const original = process.stdout.write.bind(process.stdout);
    const out: string[] = [];
    process.stdout.write = (chunk: string) => {
      out.push(chunk);
      return true;
    };
    try {
      reporter.onTestEnd(testCase, result(payload('a')));
      await reporter.onEnd();
    } finally {
      process.stdout.write = original;
    }
    expect(out.join('')).toContain('Cainary: 1 check');
  });
});

describe('reports', () => {
  it('builds a JSON report with every key present', () => {
    const report = toReport(
      [payload('a'), payload('b', { status: 'fail', flaky: true })],
      new Date('2026-12-24T00:00:00.000Z'),
    );
    expect(report).toMatchObject({
      format: 'cainary-report',
      version: 1,
      createdAt: '2026-12-24T00:00:00.000Z',
      totals: { checks: 2, passed: 1, failed: 1, regressed: 0, flaky: 1 },
    });
    expect(report.checks[0]).toEqual({
      id: 'a',
      status: 'pass',
      trend: 'no-baseline',
      flaky: false,
      passRate: 0.9,
      interval: { lower: 0.6, upper: 0.98 },
      pValue: null,
      passes: 9,
      runs: 10,
      errors: 0,
      skipped: 0,
      reason: 'a reason',
      failures: [],
    });
  });

  it('uses null for missing values', () => {
    const empty = payload('x', { status: 'fail' });
    const check = toReport([
      { ...empty, verdict: { ...empty.verdict, passRate: undefined, interval: undefined } },
    ]).checks[0];
    expect(check).toMatchObject({ passRate: null, interval: null, pValue: null });
  });

  it('formats a Markdown table with checks that need attention first', () => {
    const markdown = toMarkdown([
      payload('steady | check', { trend: 'steady' }),
      payload('flaky', { flaky: true, trend: 'noise' }),
      payload('dropped', {
        trend: 'regressed',
        verdict: { ...payload('x').verdict, trend: 'regressed', pValue: 0.0123 },
      }),
      {
        ...payload('broken', { status: 'fail' }),
        results: { passes: 0, runs: 0, errors: 3, skipped: 0 },
        verdict: {
          ...payload('x', { status: 'fail' }).verdict,
          passRate: undefined,
          interval: undefined,
        },
      },
    ]);
    expect(markdown).toBe(
      [
        '### Cainary',
        '',
        '4 checks, 3 passed, 1 failed, 1 regressed, 1 flaky',
        '',
        '| Check | Result | Passed | Pass rate (95% CI) | Against baseline |',
        '| --- | --- | --- | --- | --- |',
        '| dropped | ❌ regressed | 9/10 | 90% (60%–98%) | dropped (p = 0.012) |',
        '| broken | ❌ failed | 0/0, 3 errored | n/a | no baseline |',
        '| steady \\| check | ✅ passed | 9/10 | 90% (60%–98%) | steady |',
        '| flaky | ⚠️ passed, flaky | 9/10 | 90% (60%–98%) | dipped, likely noise |',
        '',
      ].join('\n'),
    );
  });

  it('adds the chance note with many checks', () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      payload(String(i), { trend: i === 0 ? 'regressed' : 'steady' }),
    );
    expect(toMarkdown(many)).toContain('Note: with many checks');
  });

  it('writes the JSON report and the GitHub summary', async () => {
    const dir = await tempDir();
    const summaryFile = join(dir, 'step-summary.md');
    await writeFile(summaryFile, 'earlier step\n');
    const reporter = new CainaryReporter({
      write: () => undefined,
      outputFile: 'reports/cainary.json',
      githubSummary: summaryFile,
    });
    reporter.onBegin({ configFile: join(dir, 'playwright.config.ts'), rootDir: dir } as FullConfig);
    reporter.onTestEnd(testCase, result(payload('a')));
    await reporter.onEnd();

    const report = JSON.parse(
      await readFile(join(dir, 'reports', 'cainary.json'), 'utf8'),
    ) as Report;
    expect(report.totals.checks).toBe(1);
    const summary = await readFile(summaryFile, 'utf8');
    expect(summary.startsWith('earlier step\n### Cainary')).toBe(true);
  });

  it('resolves the output file against rootDir without a config file', async () => {
    const dir = await tempDir();
    const reporter = new CainaryReporter({
      write: () => undefined,
      outputFile: 'r.json',
      githubSummary: '',
    });
    reporter.onBegin({ rootDir: dir } as FullConfig);
    reporter.onTestEnd(testCase, result(payload('a')));
    await reporter.onEnd();
    expect(JSON.parse(await readFile(join(dir, 'r.json'), 'utf8'))).toMatchObject({ version: 1 });
  });

  it('reads GITHUB_STEP_SUMMARY by default', async () => {
    const dir = await tempDir();
    const summaryFile = join(dir, 'summary.md');
    const previous = process.env['GITHUB_STEP_SUMMARY'];
    process.env['GITHUB_STEP_SUMMARY'] = summaryFile;
    try {
      const reporter = new CainaryReporter({ write: () => undefined });
      reporter.onTestEnd(testCase, result(payload('a')));
      await reporter.onEnd();
    } finally {
      if (previous === undefined) delete process.env['GITHUB_STEP_SUMMARY'];
      else process.env['GITHUB_STEP_SUMMARY'] = previous;
    }
    expect(await readFile(summaryFile, 'utf8')).toContain('| a | ✅ passed |');
  });
});
