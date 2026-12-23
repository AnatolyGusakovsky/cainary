import { randomUUID } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { parseBaseline, serializeBaseline } from '../core/baseline.js';
import type { Baseline } from '../core/baseline.js';

function isMissingFile(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT';
}

/**
 * Reads and validates a baseline file.
 *
 * @returns The baseline, or `undefined` when the file does not exist yet.
 * @throws {@link BaselineError} when the file exists but is not a valid baseline.
 */
export async function readBaselineFile(path: string): Promise<Baseline | undefined> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    if (isMissingFile(error)) {
      return undefined;
    }
    throw error;
  }
  try {
    return parseBaseline(text);
  } catch (error) {
    (error as Error).message = `${path}: ${(error as Error).message}`;
    throw error;
  }
}

/**
 * Writes a baseline file atomically: a temporary file is written first and then renamed, so a
 * crash never leaves a half-written baseline behind.
 */
export async function writeBaselineFile(path: string, baseline: Baseline): Promise<void> {
  const temporary = `${path}.${randomUUID()}.tmp`;
  await writeFile(temporary, serializeBaseline(baseline), 'utf8');
  await rename(temporary, path);
}
