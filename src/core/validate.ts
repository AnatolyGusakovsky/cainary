/** Throws a RangeError unless `value` is an integer greater than or equal to `min`. */
export function assertInteger(name: string, value: number, min: number): void {
  if (!Number.isInteger(value) || value < min) {
    throw new RangeError(`${name} must be an integer >= ${String(min)}, got ${String(value)}`);
  }
}

/** Throws a RangeError unless `passes` and `runs` describe a valid set of results. */
export function assertCounts(passes: number, runs: number): void {
  assertInteger('runs', runs, 0);
  assertInteger('passes', passes, 0);
  if (passes > runs) {
    throw new RangeError(`passes (${String(passes)}) cannot exceed runs (${String(runs)})`);
  }
}

/** Throws a RangeError unless `value` is strictly between 0 and 1. */
export function assertOpenUnit(name: string, value: number): void {
  if (!(value > 0 && value < 1)) {
    throw new RangeError(`${name} must be between 0 and 1 (exclusive), got ${String(value)}`);
  }
}
