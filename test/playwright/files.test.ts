import { mkdir, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createBaseline } from '../../src/core/baseline.js';
import { readBaselineFile, writeBaselineFile } from '../../src/playwright/files.js';
import { parsePayload } from '../../src/playwright/payload.js';
import { tempDir } from './helpers.js';

describe('baseline files', () => {
  it('returns undefined for a missing file', async () => {
    expect(await readBaselineFile(join(await tempDir(), 'none.json'))).toBeUndefined();
  });

  it('writes atomically and reads back', async () => {
    const dir = await tempDir();
    const path = join(dir, 'b.json');
    const baseline = createBaseline(new Date('2026-12-23T00:00:00.000Z'));
    await writeBaselineFile(path, baseline);
    expect(await readBaselineFile(path)).toEqual(baseline);
    expect(await readdir(dir)).toEqual(['b.json']);
    expect((await readFile(path, 'utf8')).endsWith('\n')).toBe(true);
  });

  it('rethrows other read errors', async () => {
    const dir = await tempDir();
    await mkdir(join(dir, 'folder.json'));
    await expect(readBaselineFile(join(dir, 'folder.json'))).rejects.toThrow();
  });
});

describe('parsePayload', () => {
  it('accepts a version 1 payload', () => {
    const body = JSON.stringify({
      version: 1,
      id: 'a',
      baselinePath: '/b',
      update: false,
      results: {},
      verdict: {},
    });
    expect(parsePayload(Buffer.from(body))?.id).toBe('a');
  });

  it.each(['not json', '{}', JSON.stringify({ version: 2 }), 'null'])('ignores %s', (body) => {
    expect(parsePayload(body)).toBeUndefined();
  });
});
