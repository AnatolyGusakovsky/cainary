/**
 * Deterministic "randomness" for the fictional bots: the same scenario and run index always
 * give the same answer, so the demo results are reproducible while still varying across runs
 * the way a real model does.
 */
export function chance(seed: string, index: number): number {
  let h = 2166136261;
  for (const char of `${seed}:${String(index)}`) {
    h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  }
  // mulberry32 finaliser
  h = Math.imul(h ^ (h >>> 15), h | 1);
  h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
  return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
}

/** `good` is the fixed version of each bot; `buggy` reproduces the publicly reported failure. */
export const version = process.env.DEMO_VERSION === 'buggy' ? 'buggy' : 'good';
