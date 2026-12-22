import type { RunResults } from './verdict.js';

/** The `format` value every baseline file carries. */
export const BASELINE_FORMAT = 'cainary-baseline';

/** The newest baseline format version this library reads and writes. */
export const BASELINE_VERSION = 1;

/** One test's entry in a baseline. */
export interface BaselineEntry extends RunResults {
  /** ISO 8601 time when this entry was last written. */
  readonly updatedAt: string;
}

/** A parsed baseline file. See docs/baseline-format.md. */
export interface Baseline {
  readonly format: typeof BASELINE_FORMAT;
  readonly version: typeof BASELINE_VERSION;
  /** ISO 8601 time when the file was first written. */
  readonly createdAt: string;
  /** Entries keyed by stable test ID. */
  readonly tests: Readonly<Record<string, BaselineEntry>>;
}

/** Thrown when a baseline file cannot be read. The message says what is wrong and where. */
export class BaselineError extends Error {
  override readonly name = 'BaselineError';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTimestamp(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function isCount(value: unknown, min: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min;
}

function parseEntry(id: string, value: unknown): BaselineEntry {
  const where = `tests[${JSON.stringify(id)}]`;
  if (!isRecord(value)) {
    throw new BaselineError(`${where} must be an object`);
  }
  const { runs, passes, errors, updatedAt } = value;
  if (!isCount(runs, 1)) {
    throw new BaselineError(`${where}.runs must be an integer >= 1`);
  }
  if (!isCount(passes, 0) || passes > runs) {
    throw new BaselineError(`${where}.passes must be an integer from 0 to runs`);
  }
  if (!isCount(errors, 0)) {
    throw new BaselineError(`${where}.errors must be an integer >= 0`);
  }
  if (!isTimestamp(updatedAt)) {
    throw new BaselineError(`${where}.updatedAt must be an ISO 8601 time`);
  }
  return { runs, passes, errors, updatedAt };
}

/**
 * Parses and validates the text of a baseline file.
 *
 * Unknown fields are ignored, as the format requires, so files written by later minor versions
 * stay readable.
 *
 * @throws {@link BaselineError} when the text is not a valid baseline.
 */
export function parseBaseline(text: string): Baseline {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new BaselineError(`Baseline is not valid JSON: ${(error as Error).message}`);
  }
  if (!isRecord(data)) {
    throw new BaselineError('Baseline must be a JSON object');
  }
  if (data['format'] !== BASELINE_FORMAT) {
    throw new BaselineError(`Baseline format must be "${BASELINE_FORMAT}"`);
  }
  const version = data['version'];
  if (!isCount(version, 1)) {
    throw new BaselineError('Baseline version must be an integer >= 1');
  }
  if (version > BASELINE_VERSION) {
    throw new BaselineError(
      `Baseline version ${String(version)} is newer than this version of Cainary supports (${String(BASELINE_VERSION)}). Upgrade Cainary to read it.`,
    );
  }
  const createdAt = data['createdAt'];
  if (!isTimestamp(createdAt)) {
    throw new BaselineError('Baseline createdAt must be an ISO 8601 time');
  }
  const rawTests = data['tests'];
  if (!isRecord(rawTests)) {
    throw new BaselineError('Baseline tests must be an object');
  }

  const tests: Record<string, BaselineEntry> = {};
  for (const [id, value] of Object.entries(rawTests)) {
    tests[id] = parseEntry(id, value);
  }
  return { format: BASELINE_FORMAT, version: BASELINE_VERSION, createdAt, tests };
}

/**
 * Serializes a baseline with sorted test IDs and 2-space indentation, so diffs stay small.
 * The result ends with a newline.
 */
export function serializeBaseline(baseline: Baseline): string {
  const tests: Record<string, BaselineEntry> = {};
  for (const id of Object.keys(baseline.tests).sort()) {
    const entry = baseline.tests[id];
    if (entry !== undefined) {
      const { runs, passes, errors, updatedAt } = entry;
      tests[id] = { runs, passes, errors, updatedAt };
    }
  }
  const ordered = {
    format: BASELINE_FORMAT,
    version: BASELINE_VERSION,
    createdAt: baseline.createdAt,
    tests,
  };
  return `${JSON.stringify(ordered, null, 2)}\n`;
}

/** Creates an empty baseline. */
export function createBaseline(now: Date = new Date()): Baseline {
  return {
    format: BASELINE_FORMAT,
    version: BASELINE_VERSION,
    createdAt: now.toISOString(),
    tests: {},
  };
}

/**
 * Returns a new baseline with the given results recorded. Existing entries for other tests are
 * kept. Results with no scored runs are skipped, because they carry no information.
 */
export function updateBaseline(
  baseline: Baseline,
  results: Readonly<Record<string, RunResults>>,
  now: Date = new Date(),
): Baseline {
  const updatedAt = now.toISOString();
  const tests: Record<string, BaselineEntry> = { ...baseline.tests };
  for (const [id, { runs, passes, errors }] of Object.entries(results)) {
    if (runs > 0) {
      tests[id] = { runs, passes, errors, updatedAt };
    }
  }
  return { ...baseline, tests };
}
