import { describe, expect, it } from 'vitest';
import { evaluate, formatPValue } from '../../src/core/verdict.js';

describe('evaluate', () => {
  it('passes when the pass rate meets the threshold', () => {
    const verdict = evaluate({ passes: 9, runs: 10, errors: 0 }, { threshold: 0.8 });
    expect(verdict.status).toBe('pass');
    expect(verdict.flaky).toBe(true);
    expect(verdict.trend).toBe('no-baseline');
    expect(verdict.passRate).toBe(0.9);
    expect(verdict.reason).toBe('9/10 passed (90%, 95% CI 60%–98%); meets the 80% threshold.');
  });

  it('fails when the pass rate is below the threshold', () => {
    const verdict = evaluate({ passes: 5, runs: 10, errors: 0 }, { threshold: 0.8 });
    expect(verdict.status).toBe('fail');
    expect(verdict.reason).toContain('below the 80% threshold');
  });

  it('is not flaky when every run passed or every run failed', () => {
    expect(evaluate({ passes: 10, runs: 10, errors: 0 }, { threshold: 1 }).flaky).toBe(false);
    expect(evaluate({ passes: 0, runs: 10, errors: 0 }, { threshold: 0.5 }).flaky).toBe(false);
  });

  it('uses the lower confidence bound in strict mode', () => {
    const loose = evaluate({ passes: 9, runs: 10, errors: 0 }, { threshold: 0.8 });
    const strict = evaluate({ passes: 9, runs: 10, errors: 0 }, { threshold: 0.8, strict: true });
    expect(loose.status).toBe('pass');
    expect(strict.status).toBe('fail');
    expect(strict.reason).toContain('(strict)');
  });

  it('flags a significant drop against the baseline as regressed', () => {
    const verdict = evaluate(
      { passes: 14, runs: 20, errors: 0 },
      { threshold: 0.5, baseline: { passes: 19, runs: 20 } },
    );
    expect(verdict.trend).toBe('regressed');
    expect(verdict.pValue).toBeCloseTo(0.0457, 4);
    expect(verdict.reason).toContain('regressed from 19/20 (p = 0.046)');
  });

  it('calls a small drop noise', () => {
    const verdict = evaluate(
      { passes: 8, runs: 10, errors: 0 },
      { threshold: 0.8, baseline: { passes: 9, runs: 10 } },
    );
    expect(verdict.trend).toBe('noise');
    expect(verdict.pValue).toBeCloseTo(0.5, 12);
    expect(verdict.reason).toContain('down from 9/10, likely noise (p = 0.500)');
  });

  it('respects a custom significance level', () => {
    const verdict = evaluate(
      { passes: 7, runs: 10, errors: 0 },
      { threshold: 0.5, alpha: 0.2, baseline: { passes: 10, runs: 10 } },
    );
    expect(verdict.trend).toBe('regressed');
  });

  it('is steady when the pass rate did not drop', () => {
    const verdict = evaluate(
      { passes: 9, runs: 10, errors: 0 },
      { threshold: 0.8, baseline: { passes: 8, runs: 10 } },
    );
    expect(verdict.trend).toBe('steady');
    expect(verdict.pValue).toBeUndefined();
  });

  it('ignores an empty baseline', () => {
    const verdict = evaluate(
      { passes: 9, runs: 10, errors: 0 },
      { threshold: 0.8, baseline: { passes: 0, runs: 0 } },
    );
    expect(verdict.trend).toBe('no-baseline');
  });

  it('mentions excluded errored runs', () => {
    const one = evaluate({ passes: 8, runs: 9, errors: 1 }, { threshold: 0.8 });
    const two = evaluate({ passes: 8, runs: 8, errors: 2 }, { threshold: 0.8 });
    expect(one.reason).toContain('(1 errored run excluded)');
    expect(two.reason).toContain('(2 errored runs excluded)');
  });

  it('fails with no scored runs', () => {
    const verdict = evaluate({ passes: 0, runs: 0, errors: 3 }, { threshold: 0.8 });
    expect(verdict.status).toBe('fail');
    expect(verdict.passRate).toBeUndefined();
    expect(verdict.interval).toBeUndefined();
    expect(verdict.reason).toBe('No scored runs (3 errored runs excluded).');
  });

  it.each([
    [{ threshold: 0 }],
    [{ threshold: 1.1 }],
    [{ threshold: 0.8, alpha: 0 }],
    [{ threshold: 0.8, confidence: 1 }],
  ])('rejects invalid options %o', (options) => {
    expect(() => evaluate({ passes: 1, runs: 2, errors: 0 }, options)).toThrow(RangeError);
  });

  it('rejects invalid counts', () => {
    expect(() => evaluate({ passes: 1, runs: 2, errors: -1 }, { threshold: 0.5 })).toThrow(
      RangeError,
    );
    expect(() =>
      evaluate(
        { passes: 1, runs: 2, errors: 0 },
        { threshold: 0.5, baseline: { passes: 3, runs: 2 } },
      ),
    ).toThrow(RangeError);
  });
});

describe('formatPValue', () => {
  it('uses three decimals, or "< 0.001" for tiny values', () => {
    expect(formatPValue(0.0457)).toBe('p = 0.046');
    expect(formatPValue(0.001)).toBe('p = 0.001');
    expect(formatPValue(0.0009)).toBe('p < 0.001');
  });

  it('is used in verdict reasons', () => {
    const verdict = evaluate(
      { passes: 5, runs: 40, errors: 0 },
      { threshold: 0.1, baseline: { passes: 200, runs: 200 } },
    );
    expect(verdict.reason).toContain('regressed from 200/200 (p < 0.001)');
  });
});
