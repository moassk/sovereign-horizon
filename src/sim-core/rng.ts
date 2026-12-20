/**
 * Deterministic seeded PRNG (Mulberry32).
 * Full state is a single uint32 so runs are 100% reproducible across Node & Web Worker.
 * NEVER use standard JS random generators inside sim-core.
 */
export interface RngState {
  s: number;
}

export function createRng(seed: number): RngState {
  return { s: seed >>> 0 };
}

/** Returns a deterministic float in [0, 1). */
export function nextFloat(rng: RngState): number {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextRange(rng: RngState, min: number, max: number): number {
  return min + (max - min) * nextFloat(rng);
}

export function chance(rng: RngState, p: number): boolean {
  return nextFloat(rng) < p;
}

/** Approximate normal noise (Irwin-Hall, 4 samples), mean 0, sd ~1. */
export function nextGaussian(rng: RngState): number {
  const s = nextFloat(rng) + nextFloat(rng) + nextFloat(rng) + nextFloat(rng);
  return (s - 2) * 1.7320508;
}
