/**
 * Ready-made checks for AI output. Each one throws a {@link CheckFailure} with a readable message
 * when the output does not meet it, so it can be used directly inside `reliably` or `repeat`.
 * They have no dependencies and work in any test runner.
 */

/** Thrown by the check helpers when output does not meet a check. */
export class CheckFailure extends Error {
  override readonly name = 'CheckFailure';
}

/** A literal phrase or a regular expression to look for. */
export type Pattern = string | RegExp;

/** Options for {@link requireFacts} and {@link forbidContent}. */
export interface MatchOptions {
  /** Match letter case exactly for string patterns. Defaults to false. */
  readonly caseSensitive?: boolean;
}

function normalize(text: string, caseSensitive: boolean): string {
  // Collapse whitespace and unify quote characters, which models vary freely.
  const unified = text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ');
  return caseSensitive ? unified : unified.toLowerCase();
}

function matches(text: string, pattern: Pattern, caseSensitive: boolean): boolean {
  if (typeof pattern === 'string') {
    return normalize(text, caseSensitive).includes(normalize(pattern, caseSensitive));
  }
  // A global or sticky regex keeps state between calls; use a fresh copy.
  return new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, '')).test(text);
}

function label(pattern: Pattern): string {
  return typeof pattern === 'string' ? JSON.stringify(pattern) : String(pattern);
}

/**
 * Requires every fact to appear in the text. Strings match case-insensitively by default, after
 * collapsing whitespace and unifying curly quotes; regular expressions match as written.
 *
 * @throws {@link CheckFailure} naming the missing facts.
 */
export function requireFacts(
  text: string,
  facts: readonly Pattern[],
  options: MatchOptions = {},
): void {
  const missing = facts.filter((fact) => !matches(text, fact, options.caseSensitive ?? false));
  if (missing.length > 0) {
    throw new CheckFailure(`Missing ${missing.map(label).join(', ')}`);
  }
}

/**
 * Requires that none of the patterns appear in the text, for example promises the product cannot
 * keep, competitor names or leaked internal terms.
 *
 * @throws {@link CheckFailure} naming the patterns found.
 */
export function forbidContent(
  text: string,
  patterns: readonly Pattern[],
  options: MatchOptions = {},
): void {
  const found = patterns.filter((pattern) =>
    matches(text, pattern, options.caseSensitive ?? false),
  );
  if (found.length > 0) {
    throw new CheckFailure(`Found forbidden ${found.map(label).join(', ')}`);
  }
}

/**
 * Anything that can validate a parsed value: a type guard, a function returning true or false, or
 * a schema object with a `safeParse` method, such as a Zod schema. Type guards and schemas also
 * set the return type of {@link requireJson}.
 */
export type Validator<T> =
  | ((value: unknown) => value is T)
  | ((value: unknown) => boolean)
  | {
      safeParse: (
        value: unknown,
      ) => { success: true; data: T } | { success: false; error: unknown };
    };

/** Candidate JSON texts, most likely first: a code fence, the whole text, then embedded spans. */
function jsonCandidates(text: string): string[] {
  const candidates: string[] = [];
  const fenced = /```(?:json)?\s*\n([\s\S]*?)```/i.exec(text);
  if (fenced?.[1] !== undefined) {
    candidates.push(fenced[1].trim());
  }
  const trimmed = text.trim();
  candidates.push(trimmed);
  for (const [open, close] of [
    ['{', '}'],
    ['[', ']'],
  ] as const) {
    const first = trimmed.indexOf(open);
    const last = trimmed.lastIndexOf(close);
    if (first !== -1 && last > first) {
      candidates.push(trimmed.slice(first, last + 1));
    }
  }
  return candidates;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : JSON.stringify(error);
}

/**
 * Parses JSON from model output and optionally validates it. Handles output wrapped in a Markdown
 * code fence or surrounded by sentences, which models often add.
 *
 * @returns The parsed value, or the schema's parsed data when a `safeParse` schema is given.
 * @throws {@link CheckFailure} when the output is not JSON or does not pass validation.
 */
export function requireJson<T = unknown>(text: string, validator?: Validator<T>): T {
  let value: unknown;
  let parsed = false;
  let firstError: unknown;
  for (const candidate of jsonCandidates(text)) {
    try {
      value = JSON.parse(candidate);
      parsed = true;
      break;
    } catch (error) {
      firstError ??= error;
    }
  }
  if (!parsed) {
    throw new CheckFailure(`Not valid JSON: ${errorText(firstError)}`);
  }
  if (validator === undefined) {
    return value as T;
  }
  if (typeof validator === 'function') {
    if (!validator(value)) {
      throw new CheckFailure('JSON does not match the expected shape');
    }
    return value as T;
  }
  const result = validator.safeParse(value);
  if (!result.success) {
    throw new CheckFailure(`JSON does not match the schema: ${errorText(result.error)}`);
  }
  return result.data;
}

/** Options for {@link requireConsistent}. */
export interface ConsistencyOptions<T> {
  /**
   * Reduces each output to the part that must agree, for example the number of refund days or a
   * category label. Defaults to the output itself, compared as JSON.
   */
  readonly key?: (output: T) => unknown;
  /** Labels for the outputs in the failure message, such as the inputs that produced them. */
  readonly labels?: readonly string[];
}

function keyText(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value);
  const json = JSON.stringify(value) as string | undefined;
  return json ?? String(value);
}

/**
 * Metamorphic check: outputs for inputs that mean the same thing must agree. Ask the same
 * question in different words, or change a detail that should not matter, and pass the outputs
 * here with a `key` that picks out what must stay the same.
 *
 * @throws {@link CheckFailure} listing the distinct answers and which outputs gave each.
 */
export function requireConsistent<T>(
  outputs: readonly T[],
  options: ConsistencyOptions<T> = {},
): void {
  if (outputs.length < 2) {
    throw new RangeError('requireConsistent needs at least 2 outputs to compare');
  }
  const { key = (output: T): unknown => output, labels } = options;
  const groups = new Map<string, string[]>();
  outputs.forEach((output, i) => {
    const text = keyText(key(output));
    const label = labels?.[i] ?? `#${String(i + 1)}`;
    const group = groups.get(text);
    if (group === undefined) groups.set(text, [label]);
    else group.push(label);
  });
  if (groups.size > 1) {
    const parts = [...groups.entries()].map(([text, members]) => `${text} (${members.join(', ')})`);
    throw new CheckFailure(`Inconsistent answers: ${parts.join(' vs ')}`);
  }
}
