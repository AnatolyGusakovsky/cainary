import type { FailureSummary } from '../core/failures.js';
import { formatPValue } from '../core/verdict.js';
import type { CheckPayload } from '../playwright/payload.js';

/** Counts of check outcomes in one run. */
export interface Totals {
  readonly checks: number;
  readonly passed: number;
  readonly failed: number;
  readonly regressed: number;
  readonly flaky: number;
}

/** Counts outcomes. A check can be both passed and flaky, or failed and regressed. */
export function totals(payloads: readonly CheckPayload[]): Totals {
  const failed = payloads.filter((p) => p.verdict.status === 'fail').length;
  return {
    checks: payloads.length,
    passed: payloads.length - failed,
    failed,
    regressed: payloads.filter((p) => p.verdict.trend === 'regressed').length,
    flaky: payloads.filter((p) => p.verdict.flaky).length,
  };
}

function plural(count: number, word: string): string {
  return `${String(count)} ${word}${count === 1 ? '' : 's'}`;
}

function totalsLine(t: Totals): string {
  return (
    `${plural(t.checks, 'check')}, ${String(t.passed)} passed, ${String(t.failed)} failed, ` +
    `${String(t.regressed)} regressed, ${String(t.flaky)} flaky`
  );
}

const CHANCE_NOTE = 'with many checks, a few may be flagged as regressed by chance alone.';

function chanceNoteApplies(t: Totals): boolean {
  return t.regressed > 0 && t.checks >= 20;
}

/** Formats the end-of-run console summary. */
export function summarize(payloads: readonly CheckPayload[]): string {
  const t = totals(payloads);
  const lines = ['', `Cainary: ${totalsLine(t)}`];
  const section = (title: string, items: readonly CheckPayload[]): void => {
    if (items.length > 0) {
      lines.push(`  ${title}:`);
      for (const item of items) {
        lines.push(`    ${item.id}: ${item.verdict.reason}`);
      }
    }
  };
  section(
    'Failed',
    payloads.filter((p) => p.verdict.status === 'fail'),
  );
  section(
    'Regressed',
    payloads.filter((p) => p.verdict.status !== 'fail' && p.verdict.trend === 'regressed'),
  );
  section(
    'Flaky',
    payloads.filter(
      (p) => p.verdict.status !== 'fail' && p.verdict.trend !== 'regressed' && p.verdict.flaky,
    ),
  );
  if (chanceNoteApplies(t)) {
    lines.push(`  Note: ${CHANCE_NOTE}`);
  }
  return `${lines.join('\n')}\n`;
}

/** One check in the JSON report. */
export interface ReportCheck {
  readonly id: string;
  readonly status: 'pass' | 'fail';
  readonly trend: CheckPayload['verdict']['trend'];
  readonly flaky: boolean;
  readonly passRate: number | null;
  readonly interval: { readonly lower: number; readonly upper: number } | null;
  readonly pValue: number | null;
  readonly passes: number;
  readonly runs: number;
  readonly errors: number;
  readonly skipped: number;
  readonly reason: string;
  /** The most common failure messages, most frequent first. */
  readonly failures: readonly FailureSummary[];
}

/** The JSON report written by `cainary/reporter` when `outputFile` is set. Version 1. */
export interface Report {
  readonly format: 'cainary-report';
  readonly version: 1;
  readonly createdAt: string;
  readonly totals: Totals;
  readonly checks: readonly ReportCheck[];
}

/** Builds the JSON report. Missing values are `null`, so every key is always present. */
export function toReport(payloads: readonly CheckPayload[], now: Date = new Date()): Report {
  return {
    format: 'cainary-report',
    version: 1,
    createdAt: now.toISOString(),
    totals: totals(payloads),
    checks: payloads.map(({ id, results, verdict, failures = [] }) => ({
      id,
      status: verdict.status,
      trend: verdict.trend,
      flaky: verdict.flaky,
      passRate: verdict.passRate ?? null,
      interval: verdict.interval ?? null,
      pValue: verdict.pValue ?? null,
      passes: results.passes,
      runs: results.runs,
      errors: results.errors,
      skipped: results.skipped,
      reason: verdict.reason,
      failures,
    })),
  };
}

function cell(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function percent(value: number): string {
  return `${(value * 100).toFixed(0)}%`;
}

function result(p: CheckPayload): string {
  if (p.verdict.status === 'fail') return '❌ failed';
  if (p.verdict.trend === 'regressed') return '❌ regressed';
  return p.verdict.flaky ? '⚠️ passed, flaky' : '✅ passed';
}

function trend(p: CheckPayload): string {
  switch (p.verdict.trend) {
    case 'regressed':
      return `dropped (${formatPValue(p.verdict.pValue ?? 0)})`;
    case 'noise':
      return 'dipped, likely noise';
    case 'steady':
      return 'steady';
    case 'no-baseline':
      return 'no baseline';
  }
}

/**
 * Formats a Markdown summary for the GitHub Actions job summary. Checks that need attention
 * (failed or regressed) come first.
 */
export function toMarkdown(payloads: readonly CheckPayload[]): string {
  const t = totals(payloads);
  const needsAttention = (p: CheckPayload): number =>
    p.verdict.status === 'fail' || p.verdict.trend === 'regressed' ? 0 : 1;
  const ordered = [...payloads].sort((a, b) => needsAttention(a) - needsAttention(b));
  const lines = [
    '### Cainary',
    '',
    totalsLine(t),
    '',
    '| Check | Result | Passed | Pass rate (95% CI) | Against baseline |',
    '| --- | --- | --- | --- | --- |',
  ];
  for (const p of ordered) {
    const { passRate, interval } = p.verdict;
    const rate =
      passRate === undefined || interval === undefined
        ? 'n/a'
        : `${percent(passRate)} (${percent(interval.lower)}–${percent(interval.upper)})`;
    const errors = p.results.errors > 0 ? `, ${String(p.results.errors)} errored` : '';
    lines.push(
      `| ${cell(p.id)} | ${result(p)} | ${String(p.results.passes)}/${String(p.results.runs)}${errors} | ${rate} | ${trend(p)} |`,
    );
  }
  if (chanceNoteApplies(t)) {
    lines.push('', `Note: ${CHANCE_NOTE}`);
  }
  return `${lines.join('\n')}\n`;
}
