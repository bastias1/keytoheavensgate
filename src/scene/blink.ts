export const BLINK = 0.25; // seconds a blink takes
const GAP = 0.06; // seconds between the two blinks of a double blink
const DOUBLE = 0.2; // how often a blink comes twice

// Not THREE.MathUtils.smoothstep: this file stays free of three so `npm test` runs it in bare Node.
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How shut the lids are `t` seconds into a blink: 0 open, 1 shut. They shut fast and open slower. */
export function shut(t: number) {
  const peak = BLINK * 0.4;
  return t < peak ? smooth(0, peak, t) : 1 - smooth(peak, BLINK, t);
}

/** Blinks at random, about `rate` times a minute, now and then twice in a row. */
export function createBlink(random = Math.random) {
  let left = 0.5 + random(); // time to the next blink, in average gaps between blinks
  let t = -1; // seconds into the current blink, or -1 between blinks
  let again = false; // a second blink follows this one
  return {
    /** Advances `dt` seconds and returns how shut the lids are. */
    step(dt: number, rate: number) {
      if (t < 0) {
        left -= (dt * rate) / 60; // in gap units, so moving the slider takes effect at once
        if (left > 0) return 0;
        t = 0;
        again = random() < DOUBLE;
        return 0;
      }
      t += dt;
      if (t >= BLINK + (again ? GAP : 0)) {
        if (again) {
          again = false;
          t = 0;
        } else {
          t = -1;
          left = 0.5 + random();
        }
      }
      return t < 0 ? 0 : shut(t);
    },
  };
}
