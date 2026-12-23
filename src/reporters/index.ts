import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { createBaseline, updateBaseline } from '../core/baseline.js';
import type { RunResults } from '../core/verdict.js';
import { readBaselineFile, writeBaselineFile } from '../playwright/files.js';
import { ATTACHMENT_NAME, parsePayload } from '../playwright/payload.js';
import type { CheckPayload } from '../playwright/payload.js';

/** Options for the Cainary reporter. */
export interface CainaryReporterOptions {
  /** Where to print the summary. Defaults to standard output. */
  readonly write?: (text: string) => void;
}

/**
 * Playwright reporter that prints a summary of all `reliably` checks and, when
 * `CAINARY_UPDATE_BASELINE=1` is set, writes the new baseline file. Add it next to your usual
 * reporter: `reporter: [['list'], ['cainary/reporter']]`.
 */
export default class CainaryReporter implements Reporter {
  private readonly write: (text: string) => void;
  /** Latest payload per check ID; a retry replaces the earlier attempt. */
  private readonly checks = new Map<string, CheckPayload>();

  constructor(options: CainaryReporterOptions = {}) {
    this.write = options.write ?? ((text) => process.stdout.write(text));
  }

  printsToStdio(): boolean {
    return false;
  }

  onBegin(): void {
    this.checks.clear();
  }

  onTestEnd(_test: TestCase, result: TestResult): void {
    for (const attachment of result.attachments) {
      if (attachment.name === ATTACHMENT_NAME && attachment.body !== undefined) {
        const payload = parsePayload(attachment.body);
        if (payload !== undefined) {
          this.checks.set(payload.id, payload);
        }
      }
    }
  }

  async onEnd(): Promise<void> {
    if (this.checks.size === 0) {
      return;
    }
    const payloads = [...this.checks.values()].sort((a, b) => a.id.localeCompare(b.id));
    this.write(summarize(payloads));
    await this.updateBaselines(payloads.filter((payload) => payload.update));
  }

  private async updateBaselines(payloads: readonly CheckPayload[]): Promise<void> {
    const byFile = new Map<string, Record<string, RunResults>>();
    for (const { baselinePath, id, results } of payloads) {
      const entries = byFile.get(baselinePath) ?? {};
      entries[id] = { passes: results.passes, runs: results.runs, errors: results.errors };
      byFile.set(baselinePath, entries);
    }
    for (const [path, entries] of byFile) {
      const current = (await readBaselineFile(path)) ?? createBaseline();
      await writeBaselineFile(path, updateBaseline(current, entries));
      const count = Object.keys(entries).length;
      this.write(`Cainary: recorded ${String(count)} check${count === 1 ? '' : 's'} in ${path}\n`);
    }
  }
}

/** Formats the end-of-run summary. Exported for tests. */
export function summarize(payloads: readonly CheckPayload[]): string {
  const failed = payloads.filter((p) => p.verdict.status === 'fail');
  const regressed = payloads.filter((p) => p.verdict.trend === 'regressed');
  const flaky = payloads.filter((p) => p.verdict.flaky);
  const lines = [
    '',
    `Cainary: ${String(payloads.length)} check${payloads.length === 1 ? '' : 's'}, ` +
      `${String(payloads.length - failed.length)} passed, ${String(failed.length)} failed, ` +
      `${String(regressed.length)} regressed, ${String(flaky.length)} flaky`,
  ];
  const section = (title: string, items: readonly CheckPayload[]): void => {
    if (items.length > 0) {
      lines.push(`  ${title}:`);
      for (const item of items) {
        lines.push(`    ${item.id}: ${item.verdict.reason}`);
      }
    }
  };
  section('Failed', failed);
  section(
    'Regressed',
    regressed.filter((p) => p.verdict.status !== 'fail'),
  );
  section(
    'Flaky',
    flaky.filter((p) => p.verdict.status !== 'fail' && p.verdict.trend !== 'regressed'),
  );
  if (regressed.length > 0 && payloads.length >= 20) {
    lines.push('  Note: with many checks, a few may be flagged as regressed by chance alone.');
  }
  return `${lines.join('\n')}\n`;
}
