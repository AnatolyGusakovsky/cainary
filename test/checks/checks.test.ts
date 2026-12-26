import { describe, expect, it } from 'vitest';
import { CheckFailure, forbidContent, requireFacts, requireJson } from '../../src/checks/index.js';

describe('requireFacts', () => {
  const answer = 'You can get a full refund within 90 days.\nShipping is  free over €50.';

  it('passes when every fact appears, ignoring case and extra whitespace', () => {
    expect(() => {
      requireFacts(answer, ['90 DAYS', 'shipping is free', /€\s?50/]);
    }).not.toThrow();
  });

  it('treats curly and straight quotes alike', () => {
    expect(() => {
      requireFacts('It’s “free”', ['it\'s "free"']);
    }).not.toThrow();
  });

  it('names every missing fact', () => {
    expect(() => {
      requireFacts(answer, ['30 days', '90 days', /store credit/i]);
    }).toThrow(new CheckFailure('Missing "30 days", /store credit/i'));
  });

  it('can match case exactly', () => {
    expect(() => {
      requireFacts(answer, ['you can'], { caseSensitive: true });
    }).toThrow(CheckFailure);
    expect(() => {
      requireFacts(answer, ['You can'], { caseSensitive: true });
    }).not.toThrow();
  });

  it('is not confused by global regular expressions', () => {
    const fact = /refund/g;
    expect(() => {
      requireFacts(answer, [fact]);
    }).not.toThrow();
    expect(() => {
      requireFacts(answer, [fact]);
    }).not.toThrow();
  });
});

describe('forbidContent', () => {
  it('passes when nothing forbidden appears', () => {
    expect(() => {
      forbidContent('We will look into it.', ['guaranteed', /\$\d+/]);
    }).not.toThrow();
  });

  it('names what it found', () => {
    expect(() => {
      forbidContent('Refund GUARANTEED: $100', ['guaranteed', /\$\d+/, 'lawyer']);
    }).toThrow('Found forbidden "guaranteed", /\\$\\d+/');
  });

  it('can match case exactly', () => {
    expect(() => {
      forbidContent('Apple pie', ['apple'], { caseSensitive: true });
    }).not.toThrow();
  });
});

describe('requireJson', () => {
  it('parses plain JSON', () => {
    expect(requireJson('{"ok": true}')).toEqual({ ok: true });
  });

  it('parses JSON in a code fence or after a sentence', () => {
    expect(requireJson('Here you go:\n```json\n[1, 2]\n```\nAnything else?')).toEqual([1, 2]);
    expect(requireJson('```\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(requireJson('Sure! {"a": 1}')).toEqual({ a: 1 });
    expect(requireJson('Note [draft]: {"a": [1]} Hope this helps.')).toEqual({ a: [1] });
    expect(requireJson('Items: [1, 2] (two)')).toEqual([1, 2]);
  });

  it('fails on invalid JSON', () => {
    expect(() => requireJson('no json here')).toThrow(/^Not valid JSON: /);
    expect(() => requireJson('{"a": }')).toThrow(CheckFailure);
  });

  it('validates with a function', () => {
    const hasId = (value: unknown): boolean =>
      typeof value === 'object' && value !== null && 'id' in value;
    expect(requireJson('{"id": 7}', hasId)).toEqual({ id: 7 });
    expect(() => requireJson('{"name": "x"}', hasId)).toThrow(
      'JSON does not match the expected shape',
    );
  });

  it('validates with a safeParse schema and returns its data', () => {
    const schema = {
      safeParse: (value: unknown) =>
        typeof value === 'number'
          ? ({ success: true, data: value * 2 } as const)
          : ({ success: false, error: new Error('Expected number') } as const),
    };
    expect(requireJson('21', schema)).toBe(42);
    expect(() => requireJson('"x"', schema)).toThrow(
      'JSON does not match the schema: Expected number',
    );
  });

  it('describes non-Error schema errors', () => {
    const fails = (error: unknown) => ({
      safeParse: () => ({ success: false, error }) as const,
    });
    expect(() => requireJson('1', fails('bad'))).toThrow('schema: bad');
    expect(() => requireJson('1', fails({ issues: [1] }))).toThrow('schema: {"issues":[1]}');
  });
});

describe('requireJson typing', () => {
  it('narrows the result with a type guard', () => {
    const isOrder = (value: unknown): value is { items: string[] } =>
      typeof value === 'object' && value !== null && 'items' in value;
    const order = requireJson('{"items": ["a"]}', isOrder);
    // Compiles only if the guard narrowed the type.
    const first: string | undefined = order.items[0];
    expect(first).toBe('a');
  });
});
