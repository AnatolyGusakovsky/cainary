import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { FullConfig, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { createBaseline, updateBaseline } from '../core/baseline.js';
import type { RunResults } from '../core/verdict.js';
import { readBaselineFile, writeBaselineFile } from '../playwright/files.js';
import { ATTACHMENT_NAME, parsePayload } from '../playwright/payload.js';
import type { CheckPayload } from '../playwright/payload.js';
import { summarize, toMarkdown, toReport } from './format.js';

export { summarize, toMarkdown, toReport, totals } from './format.js';
export type { Report, ReportCheck, Totals } from './format.js';

/** Options for the Cainary reporter. */
export interface CainaryReporterOptions {
  /** Where to print the summary. Defaults to standard output. */
  readonly write?: (text: string) => void;
  /**
   * Path of a JSON report to write, relative to the Playwright config file. Off by default.
   * The format is described by the exported `Report` type.
   */
  readonly outputFile?: string;
  /**
   * File to append a Markdown summary to. Defaults to `GITHUB_STEP_SUMMARY`, which GitHub Actions
   * sets, so the summary appears on the job's page. Set to `false` to turn it off.
   */
  readonly githubSummary?: string | false;
}

/**
 * Playwright reporter that prints a summary of all `reliably` checks and, when
 * `CAINARY_UPDATE_BASELINE=1` is set, writes the new baseline file. Add it next to your usual
 * reporter: `reporter: [['list'], ['cainary/reporter']]`.
 */
export default class CainaryReporter implements Reporter {
  private readonly write: (text: string) => void;
  private readonly outputFile: string | undefined;
  private readonly githubSummary: string | undefined;
  private configDir = process.cwd();
  /** Latest payload per check ID; a retry replaces the earlier attempt. */
  private readonly checks = new Map<string, CheckPayload>();

  constructor(options: CainaryReporterOptions = {}) {
    this.write = options.write ?? ((text) => process.stdout.write(text));
    this.outputFile = options.outputFile;
    const summary = options.githubSummary ?? process.env['GITHUB_STEP_SUMMARY'];
    this.githubSummary = summary === false || summary === '' ? undefined : summary;
  }

  printsToStdio(): boolean {
    return false;
  }

  onBegin(config?: FullConfig): void {
    this.checks.clear();
    if (config !== undefined) {
      this.configDir =
        config.configFile === undefined ? config.rootDir : dirname(config.configFile);
    }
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
    if (this.outputFile !== undefined) {
      const path = resolve(this.configDir, this.outputFile);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, `${JSON.stringify(toReport(payloads), null, 2)}\n`, 'utf8');
    }
    if (this.githubSummary !== undefined) {
      await appendFile(this.githubSummary, toMarkdown(payloads), 'utf8');
    }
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
