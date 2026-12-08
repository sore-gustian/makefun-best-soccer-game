// A small seeded random generator (mulberry32), so staged screenshot scenes
// and AI decisions can be replayed exactly from a seed.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** A float in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** A float in [-spread, spread). */
    jitter: (spread) => (next() * 2 - 1) * spread,
    /** True with probability p. */
    chance: (p) => next() < p,
    /** An integer in [0, n). */
    int: (n) => Math.floor(next() * n),
  };
}
