// A tiny seeded random number generator (mulberry32) so the demo scene
// and every screenshot scene play out exactly the same way on every run.
// The sandbox itself never depends on the seed; only the staged scenes do.

export function makeRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** One of the entries of `list`, picked with the seeded generator. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}
