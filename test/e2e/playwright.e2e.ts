import { execFile, execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseBaseline } from '../../src/core/baseline.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const workDirs: string[] = [];

interface Run {
  code: number;
  output: string;
}

let tarball = '';

beforeAll(async () => {
  // Pack the built package exactly as npm would publish it.
  const packDir = await mkdtemp(join(tmpdir(), 'cainary-pack-'));
  workDirs.push(packDir);
  const name = execFileSync('npm', ['pack', '--silent', '--pack-destination', packDir], {
    cwd: root,
    encoding: 'utf8',
  }).trim();
  tarball = join(packDir, name);
});

/**
 * Copies a fixture project to a temporary folder and installs the packed `cainary` into its
 * node_modules, next to links to this repository's Playwright packages.
 */
async function project(
  name: string,
  source = join(root, 'test', 'e2e', 'fixtures', name),
): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), `cainary-e2e-${name}-`));
  workDirs.push(dir);
  await cp(source, dir, { recursive: true, filter: (path) => !path.includes('node_modules') });
  const modules = join(dir, 'node_modules');
  await mkdir(join(modules, '@playwright'), { recursive: true });
  for (const pkg of ['@playwright/test', 'playwright', 'playwright-core']) {
    await symlink(join(root, 'node_modules', pkg), join(modules, pkg), 'dir');
  }
  const target = join(modules, 'cainary');
  await mkdir(target);
  execFileSync('tar', ['-xzf', tarball, '-C', target, '--strip-components=1']);
  return dir;
}

function playwright(dir: string, env: Record<string, string> = {}): Promise<Run> {
  return new Promise((done) => {
    execFile(
      process.execPath,
      [join(dir, 'node_modules', '@playwright', 'test', 'cli.js'), 'test'],
      {
        cwd: dir,
        env: { ...process.env, CI: '', FORCE_COLOR: '0', GITHUB_STEP_SUMMARY: '', ...env },
      },
      (error, stdout, stderr) => {
        done({ code: error === null ? 0 : Number(error.code ?? 1), output: stdout + stderr });
      },
    );
  });
}

afterAll(async () => {
  await Promise.all(workDirs.map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('Playwright integration', () => {
  it('records a baseline, passes against it, then catches a regression', async () => {
    const dir = await project('esm');

    const record = await playwright(dir, { CAINARY_UPDATE_BASELINE: '1' });
    expect(record.output).toContain('2 passed');
    expect(record.output).toContain('Cainary: 2 checks, 2 passed, 0 failed, 0 regressed, 1 flaky');
    expect(record.output).toContain('recorded 2 checks in');
    expect(record.code).toBe(0);

    const baseline = parseBaseline(await readFile(join(dir, 'cainary-baseline.json'), 'utf8'));
    expect(baseline.tests['bot.spec.ts > support bot > states the refund rule']).toMatchObject({
      passes: 36,
      runs: 40,
      errors: 0,
    });

    const summaryFile = join(dir, 'step-summary.md');
    const steady = await playwright(dir, { GITHUB_STEP_SUMMARY: summaryFile });
    expect(steady.code).toBe(0);
    expect(steady.output).toContain('Cainary: 2 checks, 2 passed, 0 failed, 0 regressed');

    // Playwright's own JUnit reporter carries the verdict as a test property.
    const junit = await readFile(join(dir, 'results', 'junit.xml'), 'utf8');
    expect(junit).toContain(
      '<property name="cainary" value="36/40 passed (90%, 95% CI 77%–96%); meets the 60% threshold. Failures: ',
    );
    const report = JSON.parse(await readFile(join(dir, 'results', 'cainary.json'), 'utf8')) as {
      totals: { checks: number };
      checks: { id: string; trend: string }[];
    };
    expect(report.totals.checks).toBe(2);
    expect(report.checks.map((c) => c.trend)).toEqual(['steady', 'steady']);
    expect(await readFile(summaryFile, 'utf8')).toContain(
      '| bot.spec.ts > support bot > states the refund rule | ⚠️ passed, flaky | 36/40 |',
    );

    // Quality drops from 90% to 70%: still above the 60% threshold, but a significant drop.
    const worse = await playwright(dir, { FAKE_BOT_QUALITY: '0.7' });
    expect(worse.code).not.toBe(0);
    expect(worse.output).toContain('ReliabilityError');
    expect(worse.output).toContain('Regression: 28/40 passed');
    // The error says why runs failed, not only how often.
    expect(worse.output).toMatch(/Failures: expect\(received\)\.toContain\(expected\)[^(]*\(12×\)/);
    expect(worse.output).toContain('1 regressed');
  });

  it('works when the consumer project is CommonJS', async () => {
    const dir = await project('cjs');
    const run = await playwright(dir);
    expect(run.output).toContain('1 passed');
    expect(run.output).toContain('Cainary: 1 check, 1 passed');
    expect(run.code).toBe(0);
  });

  it('catches every failure in the AI failures demo, and passes the fixed bots', async () => {
    const dir = await project('demo', join(root, 'examples', 'ai-failures'));

    const good = await playwright(dir);
    expect(good.output).toContain('Cainary: 7 checks, 7 passed, 0 failed, 0 regressed, 0 flaky');
    expect(good.code).toBe(0);

    const buggy = await playwright(dir, { DEMO_VERSION: 'buggy' });
    expect(buggy.code).not.toBe(0);
    expect(buggy.output).toContain('6 failed');
    expect(buggy.output).toContain('Failures: Missing "before travel"');
    expect(buggy.output).toContain('Inconsistent answers: "no" (plain');
    expect(buggy.output).toContain('Found forbidden "legally binding"');
    expect(buggy.output).toMatch(
      /Regression: \d+\/40 passed \(\d+%, 95% CI \d+%–\d+%\); meets the 60% threshold; regressed from 200\/200 \(p < 0\.001\)/,
    );
    expect(buggy.output).toContain('the first pick is the cheapest cable');
  });
});
