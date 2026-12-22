import { describe, expect, it } from 'vitest';
import { packageName } from '../src/index.js';

describe('package entry point', () => {
  it('loads and exposes the package name', () => {
    expect(packageName).toBe('cainary');
  });
});
