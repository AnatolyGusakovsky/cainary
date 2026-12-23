import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestInfoLike } from '../../src/playwright/reliably.js';

export interface FakeInfo extends TestInfoLike {
  readonly attachments: { name: string; body: string; contentType: string }[];
}

export function fakeInfo(dir: string, overrides: Partial<TestInfoLike> = {}): FakeInfo {
  const attachments: FakeInfo['attachments'] = [];
  return {
    titlePath: ['bot.spec.ts', 'refunds', 'states the rule'],
    annotations: [],
    project: { name: '' },
    config: { configFile: join(dir, 'playwright.config.ts'), rootDir: dir },
    attachments,
    attach: (name, options) => {
      attachments.push({
        name,
        body: String(options?.body),
        contentType: options?.contentType ?? '',
      });
      return Promise.resolve();
    },
    ...overrides,
  };
}

export function tempDir(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'cainary-test-'));
}
