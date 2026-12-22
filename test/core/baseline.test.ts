import { describe, expect, it } from 'vitest';
import {
  BaselineError,
  createBaseline,
  parseBaseline,
  serializeBaseline,
  updateBaseline,
} from '../../src/core/baseline.js';

const T1 = '2026-12-22T09:00:00.000Z';
const T2 = '2026-12-23T09:00:00.000Z';

// The example from docs/baseline-format.md.
const example = `{
  "format": "cainary-baseline",
  "version": 1,
  "createdAt": "${T1}",
  "tests": {
    "support bot > refund policy > states the 90-day rule": {
      "runs": 10,
      "passes": 9,
      "errors": 0,
      "updatedAt": "${T1}"
    }
  }
}
`;

function withTests(tests: unknown): string {
  return JSON.stringify({ format: 'cainary-baseline', version: 1, createdAt: T1, tests });
}

describe('parseBaseline', () => {
  it('reads the documented example', () => {
    const baseline = parseBaseline(example);
    expect(baseline.createdAt).toBe(T1);
    expect(baseline.tests['support bot > refund policy > states the 90-day rule']).toEqual({
      runs: 10,
      passes: 9,
      errors: 0,
      updatedAt: T1,
    });
  });

  it('ignores unknown fields', () => {
    const text = JSON.stringify({
      format: 'cainary-baseline',
      version: 1,
      createdAt: T1,
      extra: true,
      tests: { a: { runs: 2, passes: 1, errors: 0, updatedAt: T1, note: 'x' } },
    });
    expect(parseBaseline(text).tests['a']).toEqual({
      runs: 2,
      passes: 1,
      errors: 0,
      updatedAt: T1,
    });
  });

  it.each([
    ['not json', 'not valid JSON'],
    ['[]', 'must be a JSON object'],
    [JSON.stringify({ format: 'other', version: 1 }), 'format must be "cainary-baseline"'],
    [JSON.stringify({ format: 'cainary-baseline', version: 0 }), 'version must be an integer'],
    [JSON.stringify({ format: 'cainary-baseline', version: 2 }), 'Upgrade Cainary'],
    [JSON.stringify({ format: 'cainary-baseline', version: 1, createdAt: 'x' }), 'createdAt'],
    [JSON.stringify({ format: 'cainary-baseline', version: 1, createdAt: T1 }), 'tests must be'],
    [withTests({ a: 1 }), 'tests["a"] must be an object'],
    [withTests({ a: { runs: 0, passes: 0, errors: 0, updatedAt: T1 } }), '.runs'],
    [withTests({ a: { runs: 2, passes: 3, errors: 0, updatedAt: T1 } }), '.passes'],
    [withTests({ a: { runs: 2, passes: 1, errors: -1, updatedAt: T1 } }), '.errors'],
    [withTests({ a: { runs: 2, passes: 1, errors: 0 } }), '.updatedAt'],
  ])('rejects %s', (text, message) => {
    expect(() => parseBaseline(text)).toThrow(BaselineError);
    expect(() => parseBaseline(text)).toThrow(message);
  });
});

describe('serializeBaseline', () => {
  it('round-trips the documented example byte for byte', () => {
    expect(serializeBaseline(parseBaseline(example))).toBe(example);
  });

  it('sorts test IDs and drops unknown fields', () => {
    const baseline = parseBaseline(
      withTests({
        b: { runs: 1, passes: 1, errors: 0, updatedAt: T1 },
        a: { runs: 1, passes: 0, errors: 0, updatedAt: T1 },
      }),
    );
    const parsed = JSON.parse(serializeBaseline(baseline)) as { tests: Record<string, unknown> };
    expect(Object.keys(parsed.tests)).toEqual(['a', 'b']);
  });
});

describe('createBaseline and updateBaseline', () => {
  it('creates an empty baseline', () => {
    expect(createBaseline(new Date(T1))).toEqual({
      format: 'cainary-baseline',
      version: 1,
      createdAt: T1,
      tests: {},
    });
  });

  it('records new results and keeps other entries', () => {
    const start = updateBaseline(
      createBaseline(new Date(T1)),
      {
        a: { runs: 10, passes: 9, errors: 0 },
        b: { runs: 10, passes: 10, errors: 0 },
      },
      new Date(T1),
    );
    const next = updateBaseline(start, { a: { runs: 20, passes: 15, errors: 1 } }, new Date(T2));

    expect(next.createdAt).toBe(T1);
    expect(next.tests['a']).toEqual({ runs: 20, passes: 15, errors: 1, updatedAt: T2 });
    expect(next.tests['b']).toEqual({ runs: 10, passes: 10, errors: 0, updatedAt: T1 });
    expect(start.tests['a']?.runs).toBe(10);
  });

  it('skips results with no scored runs', () => {
    const next = updateBaseline(createBaseline(), { a: { runs: 0, passes: 0, errors: 5 } });
    expect(next.tests).toEqual({});
  });

  it('uses the current time by default', () => {
    const before = Date.now();
    const baseline = updateBaseline(createBaseline(), { a: { runs: 1, passes: 1, errors: 0 } });
    expect(Date.parse(baseline.createdAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(baseline.tests['a']?.updatedAt ?? '')).toBeGreaterThanOrEqual(before);
  });
});
