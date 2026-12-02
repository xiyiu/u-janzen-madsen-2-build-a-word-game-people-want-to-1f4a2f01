// A small seeded random source (mulberry32) so a ?seed=N game, and every
// staged screenshot, plays out exactly the same way every time.
export function createRandom(seed) {
  let a = seed >>> 0;
  return {
    /** A float in [0, 1). */
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** An integer in [0, n). */
    int(n) {
      return Math.floor(this.next() * n);
    },
    /** One element of `items`. */
    pick(items) {
      return items[this.int(items.length)];
    },
    /** One key of `weights` (an object of letter -> weight), by weight. */
    weighted(weights) {
      const keys = Object.keys(weights);
      let total = 0;
      for (const k of keys) total += weights[k];
      let roll = this.next() * total;
      for (const k of keys) {
        roll -= weights[k];
        if (roll <= 0) return k;
      }
      return keys[keys.length - 1];
    },
  };
}
