import { describe, expect, it } from 'vitest';
import {
  createBaseline,
  evaluate,
  parseBaseline,
  repeat,
  serializeBaseline,
  updateBaseline,
} from '../../src/index.js';

describe('core workflow', () => {
  it('repeats a check, records a baseline and detects a later regression', async () => {
    // A known-good run: 19 of 20 runs pass.
    const good = await repeat(({ index }) => index !== 7, { runs: 20 });
    const stored = serializeBaseline(updateBaseline(createBaseline(), { 'bot > refunds': good }));

    // After a change, only 14 of 20 pass.
    const current = await repeat(({ index }) => index % 10 > 2, { runs: 20 });
    const verdict = evaluate(current, {
      threshold: 0.6,
      baseline: parseBaseline(stored).tests['bot > refunds'],
    });

    expect(verdict.status).toBe('pass');
    expect(verdict.trend).toBe('regressed');
    expect(verdict.reason).toBe(
      '14/20 passed (70%, 95% CI 48%–85%); meets the 60% threshold; regressed from 19/20 (p = 0.046).',
    );
  });
});
